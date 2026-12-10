import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { BrandAsset } from '../../types/api';
import { Upload, Image as ImageIcon, Download, Trash2, Palette, Type, FileImage } from 'lucide-react';

interface WorkspaceAssetsTabProps {
  assets: BrandAsset[];
  canManage: boolean;
  onUploadAssetClick: () => void;
  onDownloadAsset: (asset: BrandAsset) => void;
  onDeleteAsset: (asset: BrandAsset) => void;
}

const ASSET_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  logo: Image as typeof Image,
  color_palette: Palette,
  typography: Type,
  brand_image: FileImage,
  promotional_asset: Image as typeof Image,
};

export const WorkspaceAssetsTab: React.FC<WorkspaceAssetsTabProps> = ({
  assets,
  canManage,
  onUploadAssetClick,
  onDownloadAsset,
  onDeleteAsset,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ivory-50 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-verdant-400" />
            <span>Brand Assets &amp; Visual Specifications</span>
          </h2>
          <p className="text-xs text-ink-300">
            Logos, hex color palettes, and typography rules for visual compliance audits. Assets are cryptographically hashed for tamper detection.
          </p>
        </div>
        {canManage && (
          <Button
            variant="copper"
            size="sm"
            onClick={onUploadAssetClick}
            leftIcon={<Upload className="w-4 h-4" />}
          >
            Upload Asset
          </Button>
        )}
      </div>

      {assets.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <Palette className="w-10 h-10 text-ink-400 mx-auto" />
            <h3 className="text-base font-semibold text-ivory-100">No Brand Assets Uploaded</h3>
            <p className="text-xs text-ink-300 max-w-md mx-auto">
              Upload logos, color palettes, and other brand assets to enable visual governance verification.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {assets.map((a) => {
            const Icon = ASSET_ICONS[a.asset_type] || ImageIcon;
            const isProtectedDownload = a.file_url.startsWith('/api/');
            return (
              <Card key={a.id} variant="elevated">
                <CardHeader className="flex-row items-start justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 text-ink-300" />
                    <Badge variant="forest" size="sm">{a.asset_type.replace('_', ' ')}</Badge>
                    <CardTitle className="text-sm truncate">{a.name}</CardTitle>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onDeleteAsset(a)}
                      aria-label={`Delete asset ${a.name}`}
                      className="text-ink-300 hover:text-scarlet-400 p-1 rounded hover:bg-ink-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {a.asset_type === 'color_palette' && a.meta_data && (
                    <div className="space-y-2">
                      <div className="rounded-lg overflow-hidden h-12 border border-ink-700">
                        {Object.entries(a.meta_data).map(([key, val]) => (
                          <div
                            key={key}
                            style={{ backgroundColor: String(val) }}
                            title={`${key}: ${val}`}
                            className="flex-1 inline-block w-1/3 h-full"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px] font-mono text-ink-300">
                        {Object.entries(a.meta_data).map(([key, val]) => (
                          <div key={key} className="truncate">
                            <span className="capitalize">{key}</span>: <span className="text-ivory-200">{String(val)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(a.asset_type === 'logo' || a.asset_type === 'brand_image' || a.asset_type === 'promotional_asset') && (
                    <div className="h-32 rounded-lg bg-ink-950 border border-ink-800 flex items-center justify-center p-2 overflow-hidden">
                      {a.file_url.startsWith('http') ? (
                        <img src={a.file_url} alt={a.name} className="max-h-full object-contain" />
                      ) : (
                        <div className="text-center text-ink-400 font-mono text-xs px-2">
                          <ImageIcon className="w-8 h-8 mx-auto mb-1 text-ink-500" />
                          <span className="block truncate max-w-[180px]">{a.file_name}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {a.asset_type === 'typography' && a.meta_data && (
                    <div className="p-3 rounded-lg bg-ink-950 border border-ink-800 font-mono text-xs space-y-1.5">
                      <div>
                        <span className="text-ink-300">Heading Font:</span>
                        <span className="text-ivory-100 font-bold ml-2">{String(a.meta_data.heading_font || 'Inter')}</span>
                      </div>
                      <div>
                        <span className="text-ink-300">Body Font:</span>
                        <span className="text-ivory-100 ml-2">{String(a.meta_data.body_font || 'Inter')}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-between items-center text-[10px] text-ink-300 font-mono pt-2 border-t border-ink-800 gap-2">
                    <span>{(a.file_size_bytes / 1024).toFixed(1)} KB</span>
                    <span className="truncate max-w-[120px]">{a.file_name}</span>
                    {isProtectedDownload && (
                      <button
                        type="button"
                        onClick={() => onDownloadAsset(a)}
                        aria-label={`Download ${a.file_name}`}
                        className="text-amber-400 hover:text-amber-300 p-1 rounded hover:bg-ink-800 inline-flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};