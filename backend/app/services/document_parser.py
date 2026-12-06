import os
import re
import hashlib
import time
from typing import List, Dict, Any, Optional
from dataclasses import dataclass, field
from PIL import Image

from app.core.config import settings
from app.core.security import generate_sha256_fingerprint
from app.models.submission import SegmentType, SubmissionType


@dataclass
class ParsedSegment:
    segment_index: int
    page_number: Optional[int]
    segment_type: SegmentType
    segment_text: str
    word_count: int
    char_count: int


@dataclass
class ParsedDocument:
    raw_text: str = ""
    segments: List[ParsedSegment] = field(default_factory=list)
    word_count: int = 0
    char_count: int = 0
    page_count: int = 1
    metadata: Dict[str, Any] = field(default_factory=dict)
    error: Optional[str] = None
    is_successful: bool = True
    processing_duration_ms: int = 0


def compute_sha256(data: bytes) -> str:
    """Calculates cryptographic SHA-256 fingerprint for data integrity and audit passports."""
    return generate_sha256_fingerprint(data)


def compute_file_sha256(file_path: str) -> str:
    """Calculates cryptographic SHA-256 hash of a file on disk."""
    hasher = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(65536):
            hasher.update(chunk)
    return hasher.hexdigest()


def count_words(text: str) -> int:
    """Accurately calculates word count from alphanumeric sequences."""
    return len(re.findall(r'\b\w+\b', text))


DISCLAIMER_KEYWORDS = [
    "disclaimer",
    "terms and conditions",
    "these statements have not been evaluated",
    "results may vary",
    "not intended to diagnose",
    "for informational purposes only",
    "forward-looking statement",
    "investors should consider",
    "all rights reserved",
    "confidential and proprietary",
    "subject to regulatory approval",
]


def classify_text_segment(text: str) -> SegmentType:
    """Heuristic structural classifier for document chunks."""
    trimmed = text.strip()
    lower = trimmed.lower()

    # Disclaimer detection
    for kw in DISCLAIMER_KEYWORDS:
        if kw in lower:
            return SegmentType.DISCLAIMER

    # List items
    if re.match(r'^(\*|-|•|\d+[\.)])\s+', trimmed):
        return SegmentType.LIST_ITEM

    # Headings
    if trimmed.startswith("#") or (
        len(trimmed) < 100
        and (
            trimmed.endswith(":")
            or trimmed.isupper()
            or trimmed.istitle()
            or not trimmed.endswith(".")
        )
        and "\n" not in trimmed
    ):
        return SegmentType.HEADING

    return SegmentType.PARAGRAPH


def split_text_into_segments(text: str, page_number: Optional[int] = None, start_index: int = 0) -> List[ParsedSegment]:
    """Splits raw continuous text into discrete semantic blocks."""
    raw_blocks = re.split(r'\n\s*\n', text)
    segments: List[ParsedSegment] = []
    idx = start_index

    for block in raw_blocks:
        clean = block.strip()
        if not clean:
            continue

        seg_type = classify_text_segment(clean)
        w_count = count_words(clean)
        c_count = len(clean)

        segments.append(
            ParsedSegment(
                segment_index=idx,
                page_number=page_number,
                segment_type=seg_type,
                segment_text=clean,
                word_count=w_count,
                char_count=c_count,
            )
        )
        idx += 1

    return segments


def parse_direct_text(text: str) -> ParsedDocument:
    """Parses plain text submitted directly through the editor."""
    start_time = time.perf_counter()
    clean = text.strip()
    if not clean:
        return ParsedDocument(
            raw_text="",
            segments=[],
            word_count=0,
            char_count=0,
            page_count=1,
            is_successful=False,
            error="Direct content submission is empty.",
            processing_duration_ms=0,
        )

    segments = split_text_into_segments(clean, page_number=1)
    duration_ms = int((time.perf_counter() - start_time) * 1000)

    return ParsedDocument(
        raw_text=clean,
        segments=segments,
        word_count=count_words(clean),
        char_count=len(clean),
        page_count=1,
        metadata={"source": "direct_text", "segments_count": len(segments)},
        is_successful=True,
        processing_duration_ms=duration_ms,
    )


def extract_from_txt(file_path: str) -> ParsedDocument:
    """Extracts content from plain text (.txt / .md) files."""
    start_time = time.perf_counter()
    try:
        with open(file_path, "rb") as f:
            raw_bytes = f.read()

        if len(raw_bytes) == 0:
            return ParsedDocument(
                is_successful=False,
                error="The uploaded text document is empty (0 bytes).",
                processing_duration_ms=0,
            )

        # Decode with utf-8 or graceful fallback
        for encoding in ["utf-8", "utf-8-sig", "latin-1", "cp1252"]:
            try:
                decoded = raw_bytes.decode(encoding)
                break
            except UnicodeDecodeError:
                continue
        else:
            decoded = raw_bytes.decode("utf-8", errors="replace")

        clean = decoded.strip()
        segments = split_text_into_segments(clean, page_number=1)
        duration_ms = int((time.perf_counter() - start_time) * 1000)

        return ParsedDocument(
            raw_text=clean,
            segments=segments,
            word_count=count_words(clean),
            char_count=len(clean),
            page_count=1,
            metadata={"format": "txt", "segments_count": len(segments)},
            is_successful=True,
            processing_duration_ms=duration_ms,
        )
    except Exception as e:
        duration_ms = int((time.perf_counter() - start_time) * 1000)
        return ParsedDocument(
            is_successful=False,
            error=f"Failed to read text document: {str(e)}",
            processing_duration_ms=duration_ms,
        )


def extract_from_pdf(file_path: str) -> ParsedDocument:
    """
    Extracts text and page-indexed structural segments from PDF documents
    using PyMuPDF with pypdf fallback.
    """
    start_time = time.perf_counter()
    try:
        import pymupdf

        with pymupdf.open(file_path) as doc:
            page_count = len(doc)
            if page_count == 0:
                return ParsedDocument(
                    is_successful=False,
                    error="The uploaded PDF contains no pages.",
                    processing_duration_ms=int((time.perf_counter() - start_time) * 1000),
                )

            all_text_blocks: List[str] = []
            segments: List[ParsedSegment] = []
            segment_index = 0

            for page_idx, page in enumerate(doc, start=1):
                # Extract structured blocks: (x0, y0, x1, y1, text, block_no, block_type)
                # block_type 0 is text; block_type 1 is image
                blocks = page.get_text("blocks")
                for block in blocks:
                    if len(block) >= 5 and block[4].strip():
                        block_text = block[4].strip()
                        all_text_blocks.append(block_text)
                        seg_type = classify_text_segment(block_text)
                        segments.append(
                            ParsedSegment(
                                segment_index=segment_index,
                                page_number=page_idx,
                                segment_type=seg_type,
                                segment_text=block_text,
                                word_count=count_words(block_text),
                                char_count=len(block_text),
                            )
                        )
                        segment_index += 1

        full_raw_text = "\n\n".join(all_text_blocks).strip()

        # Check for scanned PDF with no text layer
        if not full_raw_text:
            duration_ms = int((time.perf_counter() - start_time) * 1000)
            return ParsedDocument(
                raw_text="",
                segments=[],
                word_count=0,
                char_count=0,
                page_count=page_count,
                metadata={"format": "pdf", "is_scanned": True},
                is_successful=False,
                error="Scanned PDF detected without an embedded digital text layer. OCR engine is required for image-based PDFs.",
                processing_duration_ms=duration_ms,
            )

        duration_ms = int((time.perf_counter() - start_time) * 1000)
        return ParsedDocument(
            raw_text=full_raw_text,
            segments=segments,
            word_count=count_words(full_raw_text),
            char_count=len(full_raw_text),
            page_count=page_count,
            metadata={
                "format": "pdf",
                "engine": "PyMuPDF",
                "page_count": page_count,
                "segments_count": len(segments),
            },
            is_successful=True,
            processing_duration_ms=duration_ms,
        )
    except Exception as e:
        # Fallback to pypdf if PyMuPDF encountered an unexpected issue
        try:
            import pypdf

            reader = pypdf.PdfReader(file_path)
            pages_text = []
            segments = []
            seg_idx = 0
            for p_num, page in enumerate(reader.pages, start=1):
                t = page.extract_text() or ""
                if t.strip():
                    pages_text.append(t.strip())
                    p_segs = split_text_into_segments(t, page_number=p_num, start_index=seg_idx)
                    segments.extend(p_segs)
                    seg_idx += len(p_segs)

            combined = "\n\n".join(pages_text).strip()
            duration_ms = int((time.perf_counter() - start_time) * 1000)

            if not combined:
                return ParsedDocument(
                    raw_text="",
                    segments=[],
                    word_count=0,
                    char_count=0,
                    page_count=len(reader.pages),
                    is_successful=False,
                    error="Scanned PDF detected: no extractable text found.",
                    processing_duration_ms=duration_ms,
                )

            return ParsedDocument(
                raw_text=combined,
                segments=segments,
                word_count=count_words(combined),
                char_count=len(combined),
                page_count=len(reader.pages),
                metadata={"format": "pdf", "engine": "pypdf-fallback"},
                is_successful=True,
                processing_duration_ms=duration_ms,
            )
        except Exception as fallback_err:
            duration_ms = int((time.perf_counter() - start_time) * 1000)
            return ParsedDocument(
                is_successful=False,
                error=f"Corrupted or invalid PDF document: {str(e)} (Fallback error: {str(fallback_err)})",
                processing_duration_ms=duration_ms,
            )


def extract_from_docx(file_path: str) -> ParsedDocument:
    """
    Extracts text, headings, and table cells from Microsoft Word (.docx) documents.
    """
    start_time = time.perf_counter()
    try:
        import docx

        doc = docx.Document(file_path)
        all_blocks: List[str] = []
        segments: List[ParsedSegment] = []
        seg_index = 0

        # Extract paragraphs
        for p in doc.paragraphs:
            text = p.text.strip()
            if not text:
                continue

            all_blocks.append(text)
            # Check paragraph style
            style_name = getattr(p.style, "name", "")
            if "Heading" in style_name:
                seg_type = SegmentType.HEADING
            else:
                seg_type = classify_text_segment(text)

            segments.append(
                ParsedSegment(
                    segment_index=seg_index,
                    page_number=1,
                    segment_type=seg_type,
                    segment_text=text,
                    word_count=count_words(text),
                    char_count=len(text),
                )
            )
            seg_index += 1

        # Extract tables
        for table_idx, table in enumerate(doc.tables, start=1):
            for row in table.rows:
                row_cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                if row_cells:
                    row_text = " | ".join(row_cells)
                    all_blocks.append(row_text)
                    segments.append(
                        ParsedSegment(
                            segment_index=seg_index,
                            page_number=1,
                            segment_type=SegmentType.TABLE_ROW,
                            segment_text=row_text,
                            word_count=count_words(row_text),
                            char_count=len(row_text),
                        )
                    )
                    seg_index += 1

        raw_text = "\n\n".join(all_blocks).strip()
        duration_ms = int((time.perf_counter() - start_time) * 1000)

        if not raw_text:
            return ParsedDocument(
                is_successful=False,
                error="The uploaded DOCX document contains no readable text or paragraphs.",
                processing_duration_ms=duration_ms,
            )

        return ParsedDocument(
            raw_text=raw_text,
            segments=segments,
            word_count=count_words(raw_text),
            char_count=len(raw_text),
            page_count=1,
            metadata={"format": "docx", "segments_count": len(segments)},
            is_successful=True,
            processing_duration_ms=duration_ms,
        )
    except Exception as e:
        duration_ms = int((time.perf_counter() - start_time) * 1000)
        return ParsedDocument(
            is_successful=False,
            error=f"Corrupted or invalid Word (.docx) document: {str(e)}",
            processing_duration_ms=duration_ms,
        )


def extract_from_image(file_path: str) -> ParsedDocument:
    """
    Extracts visual dimensions and OCR typography from image assets.
    Provides graceful fallback when Tesseract OCR binary is not present on the host OS.
    """
    start_time = time.perf_counter()
    try:
        with Image.open(file_path) as img:
            width, height = img.size
            img_format = img.format or "IMAGE"
            mode = img.mode

        ocr_text = ""
        ocr_available = False

        # Check pytesseract when OCR is enabled
        if settings.OCR_ENABLED:
            try:
                import pytesseract

                try:
                    with Image.open(file_path) as ocr_img:
                        ocr_text = pytesseract.image_to_string(ocr_img).strip()
                    ocr_available = True
                except Exception:
                    # Tesseract executable not installed on host PATH
                    ocr_available = False
            except ImportError:
                ocr_available = False

        duration_ms = int((time.perf_counter() - start_time) * 1000)

        metadata = {
            "format": img_format,
            "dimensions": f"{width}x{height}",
            "width": width,
            "height": height,
            "mode": mode,
            "ocr_available": ocr_available,
        }

        if ocr_text:
            segments = split_text_into_segments(ocr_text, page_number=1)
            return ParsedDocument(
                raw_text=ocr_text,
                segments=segments,
                word_count=count_words(ocr_text),
                char_count=len(ocr_text),
                page_count=1,
                metadata=metadata,
                is_successful=True,
                processing_duration_ms=duration_ms,
            )
        else:
            # Asset indexed with visual metadata
            summary_text = (
                f"Visual Brand Asset Ingested: [{img_format} Creative, Dimensions: {width}x{height}px, Color Mode: {mode}]. "
                f"{'No embedded typography detected in visual asset.' if ocr_available else 'OCR engine binary not installed on host; visual metadata preserved for ClaimGuard visual governance.'}"
            )
            segment = ParsedSegment(
                segment_index=0,
                page_number=1,
                segment_type=SegmentType.VISUAL_METADATA,
                segment_text=summary_text,
                word_count=count_words(summary_text),
                char_count=len(summary_text),
            )
            return ParsedDocument(
                raw_text=summary_text,
                segments=[segment],
                word_count=count_words(summary_text),
                char_count=len(summary_text),
                page_count=1,
                metadata=metadata,
                is_successful=True,
                processing_duration_ms=duration_ms,
            )
    except Exception as e:
        duration_ms = int((time.perf_counter() - start_time) * 1000)
        return ParsedDocument(
            is_successful=False,
            error=f"Failed to inspect or process image file: {str(e)}",
            processing_duration_ms=duration_ms,
        )


def parse_document(file_path: str, filename: str, mime_type: str = "") -> ParsedDocument:
    """
    Dispatcher function routing file to appropriate extractor based on extension and MIME type.
    """
    if not os.path.exists(file_path):
        return ParsedDocument(
            is_successful=False,
            error=f"Source file not found at storage location.",
        )

    file_size = os.path.getsize(file_path)
    if file_size == 0:
        return ParsedDocument(
            is_successful=False,
            error="The uploaded file is completely empty (0 bytes). Content could not be extracted.",
        )

    ext = os.path.splitext(filename)[1].lower()

    if ext in [".txt", ".md", ".csv"]:
        return extract_from_txt(file_path)
    elif ext == ".pdf":
        return extract_from_pdf(file_path)
    elif ext in [".docx", ".doc"]:
        return extract_from_docx(file_path)
    elif ext in [".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"]:
        return extract_from_image(file_path)
    else:
        return ParsedDocument(
            is_successful=False,
            error=f"Unsupported document format: '{ext}'. Supported formats are: PDF, DOCX, TXT, MD, PNG, JPG, WEBP.",
        )

