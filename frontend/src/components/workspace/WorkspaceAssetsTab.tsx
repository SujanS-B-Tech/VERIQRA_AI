import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { BrandAsset } from '../../types/api';
import { Upload, Image as ImageIcon, Download, Trash2 } from 'lucide-react';

interface WorkspaceAssetsTabProps {
  assets: BrandAsset[];
  canManage: boolean;
  onUploadAssetClick: () => void;
  onDownloadAsset: (asset: BrandAsset) => void;
  onDeleteAsset: (asset: BrandAsset) => void;
}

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
          <h2 className="text-base font-semibold text-ivory-50">Brand Assets &amp; Visual Specifications</h2>
          <p className="text-xs text-charcoal-400">
            Logos, hex color palettes, and typography rules for visual compliance audits.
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
          <CardContent className="py-8 text-center text-charcoal-500 text-xs">
            No brand assets uploaded for this workspace.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {assets.map((a) => {
            const isProtectedDownload = a.file_url.startsWith('/api/');
            return (
              <Card key={a.id}>
                <CardHeader>
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge variant="forest" size="sm">{a.asset_type}</Badge>
                    <CardTitle className="text-sm truncate">{a.name}</CardTitle>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onDeleteAsset(a)}
                      aria-label={`Delete asset ${a.name}`}
                      className="text-charcoal-500 hover:text-rose-400 p-1 rounded hover:bg-charcoal-800 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {a.asset_type === 'color_palette' && a.meta_data && (
                    <div className="space-y-2">
                      <div className="flex rounded-lg overflow-hidden h-12 border border-charcoal-750">
                        {Object.entries(a.meta_data).map(([key, val]) => (
                          <div
                            key={key}
                            style={{ backgroundColor: String(val) }}
                            title={`${key}: ${val}`}
                            className="flex-1"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[11px] font-mono text-charcoal-400">
                        {Object.entries(a.meta_data).map(([key, val]) => (
                          <div key={key} className="truncate">
                            <span className="capitalize">{key}</span>: <span className="text-ivory-200">{String(val)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(a.asset_type === 'logo' || a.asset_type === 'brand_image' || a.asset_type === 'promotional_asset') && (
                    <div className="h-32 rounded-lg bg-charcoal-950 border border-charcoal-800 flex items-center justify-center p-2 overflow-hidden">
                      {a.file_url.startsWith('http') ? (
                        <img src={a.file_url} alt={a.name} className="max-h-full object-contain" />
                      ) : (
                        <div className="text-center text-charcoal-500 font-mono text-xs px-2">
                          <ImageIcon className="w-8 h-8 mx-auto mb-1 text-charcoal-600" />
                          <span className="block truncate max-w-[180px]">{a.file_name}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {a.asset_type === 'typography' && a.meta_data && (
                    <div className="p-3 rounded-lg bg-charcoal-950 border border-charcoal-800 font-mono text-xs space-y-1.5 text-charcoal-300">
                      <div>Heading: <span className="text-ivory-100 font-bold">{String(a.meta_data.heading_font || 'Inter')}</span></div>
                      <div>Body: <span className="text-ivory-100">{String(a.meta_data.body_font || 'Inter')}</span></div>
                    </div>
                  )}

                  <div className="flex justify-between items-center text-[10px] text-charcoal-400 font-mono pt-2 border-t border-charcoal-800 gap-2">
                    <span>{(a.file_size_bytes / 1024).toFixed(1)} KB</span>
                    <span className="truncate max-w-[120px]">{a.file_name}</span>
                    {isProtectedDownload && (
                      <button
                        type="button"
                        onClick={() => onDownloadAsset(a)}
                        aria-label={`Download ${a.file_name}`}
                        className="text-copper-400 hover:text-copper-300 p-1 rounded hover:bg-charcoal-800 inline-flex items-center gap-1"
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
