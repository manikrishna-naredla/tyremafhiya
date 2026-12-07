import React, { useState } from 'react';
import { Upload, Link as LinkIcon, Sparkles, Image as ImageIcon } from 'lucide-react';
import { uploadImageToCloudinaryOrDataUrl } from '../utils/cloudinary';

export const BUILTIN_HD_ASSETS: Array<{ label: string; url: string }> = [
  { label: '8K Sports Car Hero', url: '/src/assets/images/hd_hero_sports_car_1796478572353.jpg' },
  { label: '8K Store Showroom', url: '/src/assets/images/hd_store_tyre_display_1796478580431.jpg' },
  { label: '8K Wheel Balancing', url: '/src/assets/images/hd_service_wheel_balancing_1796478573089.jpg' },
  { label: '8K Laser Alignment', url: '/src/assets/images/hd_service_wheel_alignment_1796478574525.jpg' },
  { label: '8K Nitrogen Inflator', url: '/src/assets/images/hd_service_nitrogen_air_1796478576157.jpg' },
  { label: '8K Tyre Changer', url: '/src/assets/images/hd_service_tyre_change_1796478575567.jpg' },
  { label: 'HD Puncture Vector SVG', url: '/extracted-assets/hd-puncture.svg' },
  { label: 'Default Wheel Emblem SVG', url: '/icon.svg' },
];

interface ImageUrlOrUploadProps {
  label: string;
  value: string;
  onChange: (newUrl: string) => void;
  placeholder?: string;
  helperText?: string;
  previewAspect?: 'square' | 'wide' | 'banner';
  compact?: boolean;
  onUploadSuccess?: (label: string) => void;
  onUploadError?: (msg: string) => void;
}

export const ImageUrlOrUpload: React.FC<ImageUrlOrUploadProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Paste image URL (https://... or /src/assets/...) or upload a file',
  helperText,
  previewAspect = 'wide',
  compact = false,
  onUploadSuccess,
  onUploadError,
}) => {
  const [uploading, setUploading] = useState(false);
  const [showPresets, setShowPresets] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploadedUrl = await uploadImageToCloudinaryOrDataUrl(file);
      onChange(uploadedUrl);
      onUploadSuccess?.(label);
    } catch (err) {
      onUploadError?.(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const previewSizeClass =
    previewAspect === 'square'
      ? 'w-16 h-16'
      : previewAspect === 'banner'
        ? 'w-28 h-14'
        : 'w-24 h-16';

  return (
    <div className="bg-zinc-950/90 border border-zinc-800/90 rounded-lg p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-300">
            {label}
          </label>
          {helperText && <p className="text-[11px] text-zinc-500 mt-0.5">{helperText}</p>}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPresets((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-[11px] font-semibold text-amber-400 transition-colors cursor-pointer"
            title="Choose from built-in 8K HD images"
          >
            <Sparkles className="w-3 h-3" />
            HD Presets
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" />
            {uploading ? 'Uploading...' : 'Upload File'}
            <input
              type="file"
              accept="image/*,.svg,.ico"
              className="hidden"
              disabled={uploading}
              onChange={handleFileChange}
            />
          </label>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`${previewSizeClass} shrink-0 rounded-md bg-zinc-900 border border-zinc-800 overflow-hidden flex items-center justify-center relative`}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/icon.svg';
              }}
            />
          ) : (
            <ImageIcon className="w-5 h-5 text-zinc-600" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="relative flex items-center">
            <LinkIcon className="w-3.5 h-3.5 text-zinc-500 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={value || ''}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className="w-full bg-zinc-900 border border-zinc-800 focus:border-amber-400/70 rounded-md pl-8 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none font-mono"
            />
          </div>
          {!compact && (
            <p className="text-[11px] text-zinc-500 truncate">
              Supports direct Image URL (`https://...`), SVG/ICO path, or instant local file upload.
            </p>
          )}
        </div>
      </div>

      {showPresets && (
        <div className="pt-2 border-t border-zinc-800/80 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {BUILTIN_HD_ASSETS.map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                onChange(preset.url);
                setShowPresets(false);
              }}
              className={`group flex items-center gap-2 p-1.5 rounded border text-left transition-all cursor-pointer ${
                value === preset.url
                  ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900/70 hover:border-zinc-700 text-zinc-300'
              }`}
            >
              <img
                src={preset.url}
                alt={preset.label}
                className="w-8 h-8 rounded object-cover bg-zinc-950 shrink-0"
              />
              <span className="text-[11px] font-medium leading-tight line-clamp-2">
                {preset.label}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
