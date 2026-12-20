import React, { useMemo, useState } from 'react';
import {
  Download,
  Film,
  Image as ImageIcon,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { MediaItem } from '../types/camera';
import { formatFileSize } from '../utils/cameraMath';
import { downloadUncompressedMedia } from '../utils/storage';

interface GalleryModalProps {
  items: MediaItem[];
  initialSelectedId?: string | null;
  onClose: () => void;
  onEdit: (item: MediaItem) => void;
  onDelete: (id: string) => void;
}

export const GalleryModal: React.FC<GalleryModalProps> = ({
  items,
  initialSelectedId = null,
  onClose,
  onEdit,
  onDelete,
}) => {
  const [filter, setFilter] = useState<'all' | 'photo' | 'video'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? items[0]?.id ?? null
  );
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.kind === filter);
  }, [items, filter]);

  const selectedItem =
    filteredItems.find((i) => i.id === selectedId) ?? filteredItems[0] ?? null;

  const handleExport = (item: MediaItem) => {
    downloadUncompressedMedia(item);
    setExportNotice(`Export lancé : ${item.title}`);
    window.setTimeout(() => setExportNotice(null), 2600);
  };

  const handleDelete = (id: string) => {
    onDelete(id);
    if (selectedId === id) {
      const next = filteredItems.find((i) => i.id !== id);
      setSelectedId(next?.id ?? null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 h-14 bg-[#121212] border-b border-white/12 shrink-0">
        <div className="flex items-center gap-4">
          <h2 className="text-sm font-semibold text-white whitespace-nowrap shrink-0">
            Galerie ({items.length})
          </h2>
          <div className="flex items-center gap-1 bg-black/50 p-1 rounded-lg">
            {([
              { id: 'all', label: 'Tout' },
              { id: 'photo', label: 'Photos' },
              { id: 'video', label: 'Vidéos' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  filter === tab.id ? 'bg-white/18 text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la galerie"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      {/* Body */}
      {items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 gap-2">
          <ImageIcon className="h-10 w-10 text-white/30" />
          <p className="text-sm text-white/75">Aucun média capturé pour le moment.</p>
          <button
            type="button"
            onClick={onClose}
            className="mt-2 min-h-[40px] px-4 rounded-lg bg-[#FFD60A] text-black text-xs font-semibold"
          >
            Retour au viseur
          </button>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_360px]">
          {/* Lightbox preview + Thumbnail strip */}
          <div className="flex flex-col min-h-0 bg-black">
            <div className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-6 overflow-hidden relative">
              {selectedItem ? (
                selectedItem.kind === 'video' && selectedItem.mimeType.includes('webm') ? (
                  <video
                    key={selectedItem.id}
                    src={selectedItem.src}
                    controls
                    playsInline
                    className="max-h-full max-w-full rounded-lg bg-[#0d0d0f]"
                  />
                ) : (
                  <img
                    src={selectedItem.src}
                    alt={selectedItem.title}
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain rounded-lg"
                  />
                )
              ) : (
                <p className="text-sm text-white/55">Aucun élément dans ce filtre.</p>
              )}

              {exportNotice && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg bg-[#1c1c1e] border border-white/15 text-xs text-white">
                  {exportNotice}
                </div>
              )}
            </div>

            {/* Bottom horizontal thumbnail filmstrip */}
            <div className="h-24 shrink-0 bg-[#121212] border-t border-white/10 px-4 py-3 flex items-center gap-2.5 overflow-x-auto">
              {filteredItems.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    aria-label={`Ouvrir ${item.title}`}
                    className={`relative h-16 w-24 rounded-md overflow-hidden shrink-0 border-2 transition-all ${
                      isSelected ? 'border-[#FFD60A] scale-[1.03]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={item.thumbnailSrc}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    {item.kind === 'video' && (
                      <span className="absolute bottom-1 right-1 bg-black/75 rounded p-0.5 text-[#FF6B00]">
                        <Film className="h-3 w-3" />
                      </span>
                    )}
                    {item.burstCount && item.burstCount > 1 && (
                      <span className="absolute bottom-1 left-1 px-1 text-[10px] font-mono tabular-nums bg-black/75 text-[#FFD60A] rounded">
                        ×{item.burstCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Metadata & Actions Panel */}
          {selectedItem && (
            <aside className="border-t lg:border-t-0 lg:border-l border-white/12 bg-[#121212] p-5 overflow-y-auto flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-white/55 font-mono tabular-nums">
                    <span>{selectedItem.kind === 'video' ? 'Vidéo cinéma' : 'Photo'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedItem.metadata.lensLabel} ({selectedItem.metadata.focalLengthMm} mm)</span>
                    {selectedItem.metadata.durationSec != null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{selectedItem.metadata.durationSec}s</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-white mt-1">
                    {selectedItem.title}
                  </h3>
                  <p className="text-xs text-white/50 mt-0.5 font-mono tabular-nums">
                    {new Date(selectedItem.metadata.capturedAt).toLocaleString('fr-FR', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>

                {/* Unboxed EXIF / Cinema metadata list */}
                <div className="border-t border-white/10 pt-4 flex flex-col gap-2.5 text-xs">
                  <h4 className="font-semibold text-white/90">
                    {selectedItem.kind === 'video' ? 'Métadonnées cinéma' : 'Données EXIF'}
                  </h4>
                  <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 font-mono tabular-nums">
                    <div>
                      <dt className="text-white/45 text-[10px]">Résolution</dt>
                      <dd className="text-white/90">{selectedItem.metadata.resolution}</dd>
                    </div>
                    <div>
                      <dt className="text-white/45 text-[10px]">Ouverture</dt>
                      <dd className="text-white/90">{selectedItem.metadata.aperture}</dd>
                    </div>
                    <div>
                      <dt className="text-white/45 text-[10px]">ISO</dt>
                      <dd className="text-white/90">{selectedItem.metadata.iso}</dd>
                    </div>
                    <div>
                      <dt className="text-white/45 text-[10px]">Obturateur</dt>
                      <dd className="text-white/90">
                        {selectedItem.metadata.shutterAngle
                          ? `${selectedItem.metadata.shutterAngle} (${selectedItem.metadata.shutterSpeed})`
                          : selectedItem.metadata.shutterSpeed}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-white/45 text-[10px]">Balance blancs</dt>
                      <dd className="text-white/90">
                        {selectedItem.metadata.whiteBalanceKelvin}K
                        {selectedItem.metadata.tint !== 0
                          ? ` (${selectedItem.metadata.tint > 0 ? '+' : ''}${selectedItem.metadata.tint})`
                          : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-white/45 text-[10px]">Poids du fichier</dt>
                      <dd className="text-white/90">{formatFileSize(selectedItem.metadata.fileSizeBytes)}</dd>
                    </div>

                    {selectedItem.metadata.fps && (
                      <div>
                        <dt className="text-white/45 text-[10px]">Cadence</dt>
                        <dd className="text-[#FF6B00]">{selectedItem.metadata.fps} FPS</dd>
                      </div>
                    )}
                    {selectedItem.metadata.codec && (
                      <div>
                        <dt className="text-white/45 text-[10px]">Codec</dt>
                        <dd className="text-[#FF6B00]">{selectedItem.metadata.codec}</dd>
                      </div>
                    )}
                    {selectedItem.metadata.colorSpace && (
                      <div>
                        <dt className="text-white/45 text-[10px]">Profil colorimétrique</dt>
                        <dd className="text-white/90">{selectedItem.metadata.colorSpace}</dd>
                      </div>
                    )}
                    {selectedItem.metadata.lutName && (
                      <div>
                        <dt className="text-white/45 text-[10px]">LUT 3D appliquée</dt>
                        <dd className="text-[#FF6B00] truncate">{selectedItem.metadata.lutName}</dd>
                      </div>
                    )}
                    {selectedItem.metadata.styleName && (
                      <div>
                        <dt className="text-white/45 text-[10px]">Style photo</dt>
                        <dd className="text-[#FFD60A]">{selectedItem.metadata.styleName}</dd>
                      </div>
                    )}
                    {selectedItem.metadata.lightingMode && (
                      <div>
                        <dt className="text-white/45 text-[10px]">Éclairage portrait</dt>
                        <dd className="text-[#FFD60A] capitalize">{selectedItem.metadata.lightingMode}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2 pt-4 border-t border-white/10">
                {selectedItem.kind === 'photo' && (
                  <button
                    type="button"
                    onClick={() => onEdit(selectedItem)}
                    className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-[#FFD60A] text-black text-sm font-semibold hover:bg-[#ffe043] transition-colors"
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <span>Retoucher la photo</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleExport(selectedItem)}
                  className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-white/12 hover:bg-white/18 text-white text-sm font-medium transition-colors"
                >
                  <Download className="h-4 w-4" />
                  <span>Exporter sans compression</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(selectedItem.id)}
                  className="min-h-[40px] w-full flex items-center justify-center gap-2 rounded-xl text-[#FF3B30] hover:bg-[#FF3B30]/12 text-xs font-medium transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Supprimer</span>
                </button>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
