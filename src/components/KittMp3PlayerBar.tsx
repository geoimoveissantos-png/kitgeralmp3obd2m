import React, { useMemo, useState } from 'react';
import {
  FolderOpen,
  FolderPlus,
  Library,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Upload,
  Usb,
  X,
} from 'lucide-react';
import { PlayableMp3Track } from '../hooks/useUsbMp3Player';
import { Mp3FolderRecord, Mp3TrackRecord } from '../models/authModels';

interface KittMp3PlayerBarProps {
  isVisible: boolean;
  tracks: PlayableMp3Track[];
  currentIndex: number;
  currentTrack: PlayableMp3Track | null;
  isPlaying: boolean;
  mp3Error: string | null;
  currentTimeSec: number;
  durationSec: number;
  isEqualizerOpen: boolean;
  isLibraryOpen: boolean;
  canUploadMp3: boolean;
  cloudFolders: Mp3FolderRecord[];
  cloudTracks: Mp3TrackRecord[];
  selectedFolderFilter: string;
  isUploadingMp3: boolean;
  onToggleEqualizer: () => void;
  onToggleLibrary: () => void;
  onTogglePlayPause: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSelectFiles: () => void;
  onSelectFolder: () => void;
  onOpenCloudUpload: () => void;
  onCreateFolder: (name: string) => Promise<boolean>;
  onDeleteFolder: (folderId: string) => void;
  onSelectFolderFilter: (filterId: string) => void;
  onMoveTrackToFolder: (trackId: string, folderId: string | null) => void;
  onDeleteCloudTrack: (trackId: string) => void;
  onPlayCloudTracks: (list: Mp3TrackRecord[], startIndex?: number) => void;
  onClose: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatFileMb(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export const KittMp3PlayerBar: React.FC<KittMp3PlayerBarProps> = ({
  isVisible,
  tracks,
  currentIndex,
  currentTrack,
  isPlaying,
  mp3Error,
  currentTimeSec,
  durationSec,
  isEqualizerOpen,
  isLibraryOpen,
  canUploadMp3,
  cloudFolders,
  cloudTracks,
  selectedFolderFilter,
  isUploadingMp3,
  onToggleEqualizer,
  onToggleLibrary,
  onTogglePlayPause,
  onPrevTrack,
  onNextTrack,
  onSelectFiles,
  onSelectFolder,
  onOpenCloudUpload,
  onCreateFolder,
  onDeleteFolder,
  onSelectFolderFilter,
  onMoveTrackToFolder,
  onDeleteCloudTrack,
  onPlayCloudTracks,
  onClose,
}) => {
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);

  const filteredCloudTracks = useMemo(() => {
    if (selectedFolderFilter === 'ALL') return cloudTracks;
    if (selectedFolderFilter === 'UNCATEGORIZED') {
      return cloudTracks.filter((t) => !t.folderId);
    }
    return cloudTracks.filter((t) => t.folderId === selectedFolderFilter);
  }, [cloudTracks, selectedFolderFilter]);

  const uncategorizedCount = useMemo(
    () => cloudTracks.filter((t) => !t.folderId).length,
    [cloudTracks]
  );

  if (!isVisible) return null;

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed || isCreatingFolder) return;
    setIsCreatingFolder(true);
    const ok = await onCreateFolder(trimmed);
    setIsCreatingFolder(false);
    if (ok) {
      setNewFolderName('');
    }
  };

  const activeFolderObj = cloudFolders.find(
    (f) => f.id === selectedFolderFilter
  );

  return (
    <section
      aria-label="Reprodutor MP3 Pen Drive e Meus Arquivos"
      className="w-full rounded-[16px] bg-[#0C1017] border border-[#E6FF2B]/55 p-3 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <Usb size={16} className="text-[#E6FF2B] shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-orbitron font-bold text-[11px] text-[#F2F6FF]">
                {currentTrack?.source === 'cloud'
                  ? 'MEUS ARQUIVOS MP3'
                  : 'PEN DRIVE MP3'}
              </span>
              {tracks.length > 0 && (
                <span className="font-mono-tech text-[10px] text-[#E6FF2B]">
                  {String(currentIndex + 1).padStart(2, '0')}/
                  {String(tracks.length).padStart(2, '0')}
                </span>
              )}
            </div>
            <p className="font-mono-tech text-[11px] text-[#00E5FF] truncate">
              {currentTrack
                ? currentTrack.name
                : 'Selecione os arquivos MP3 do Pen Drive ou dos seus arquivos'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar reprodutor MP3"
          className="w-9 h-9 rounded-lg bg-[#131923] border border-[#283244] hover:border-[#FF1E27] flex items-center justify-center text-[#A7B3C7] hover:text-[#F2F6FF] cursor-pointer shrink-0"
        >
          <X size={15} />
        </button>
      </div>

      {mp3Error && (
        <p className="font-mono-tech text-[11px] text-[#E6FF2B] leading-snug">
          {mp3Error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevTrack}
            disabled={tracks.length === 0}
            aria-label="Música anterior"
            className="w-10 h-10 rounded-[10px] bg-[#131923] hover:bg-[#1A2230] disabled:opacity-45 border border-[#283244] flex items-center justify-center text-[#F2F6FF] cursor-pointer disabled:cursor-not-allowed"
          >
            <SkipBack size={16} />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pausar MP3' : 'Tocar MP3'}
            className="min-h-[40px] rounded-[10px] px-3.5 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10.5px] cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: isPlaying ? '#E6FF2B' : '#131923',
              border: '1px solid #E6FF2B',
              color: isPlaying ? '#06080C' : '#E6FF2B',
            }}
          >
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            <span>{isPlaying ? 'PAUSAR' : 'TOCAR'}</span>
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            disabled={tracks.length === 0}
            aria-label="Próxima música"
            className="w-10 h-10 rounded-[10px] bg-[#131923] hover:bg-[#1A2230] disabled:opacity-45 border border-[#283244] flex items-center justify-center text-[#F2F6FF] cursor-pointer disabled:cursor-not-allowed"
          >
            <SkipForward size={16} />
          </button>

          {tracks.length > 0 && (
            <span className="font-mono-tech text-[10.5px] text-[#A7B3C7] ml-1.5">
              {formatDuration(currentTimeSec)} / {formatDuration(durationSec)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSelectFiles}
            className="min-h-[40px] rounded-[10px] bg-[#131923] hover:bg-[#1A2230] border border-[#00E5FF]/60 px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#00E5FF] cursor-pointer whitespace-nowrap"
          >
            <Music size={14} />
            <span>MP3 PEN DRIVE</span>
          </button>

          <button
            type="button"
            onClick={onSelectFolder}
            className="min-h-[40px] rounded-[10px] bg-[#131923] hover:bg-[#1A2230] border border-[#283244] hover:border-[#E6FF2B]/60 px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#A7B3C7] cursor-pointer whitespace-nowrap"
          >
            <FolderOpen size={14} />
            <span>PASTA USB</span>
          </button>

          <button
            type="button"
            onClick={onToggleLibrary}
            aria-expanded={isLibraryOpen}
            className="min-h-[40px] rounded-[10px] px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] border cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: isLibraryOpen ? '#22E65A' : '#131923',
              borderColor: '#22E65A',
              color: isLibraryOpen ? '#06080C' : '#22E65A',
            }}
          >
            <Library size={14} />
            <span>
              MEUS MP3{cloudTracks.length > 0 ? ` (${cloudTracks.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleEqualizer}
            aria-expanded={isEqualizerOpen}
            className="min-h-[40px] rounded-[10px] px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] border cursor-pointer transition-colors whitespace-nowrap"
            style={{
              backgroundColor: isEqualizerOpen ? '#00E5FF' : '#131923',
              borderColor: isEqualizerOpen ? '#00E5FF' : '#00E5FF',
              color: isEqualizerOpen ? '#06080C' : '#00E5FF',
            }}
          >
            <SlidersHorizontal size={14} />
            <span>EQUALIZADOR</span>
          </button>
        </div>
      </div>

      {/* Meus Arquivos MP3 & Category Folders Section */}
      {isLibraryOpen && (
        <div className="rounded-xl bg-[#090C12] border border-[#283244] p-3 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-orbitron font-bold text-[10.5px] text-[#22E65A]">
                MEUS ARQUIVOS MP3 & PASTAS DE CATEGORIAS
              </h3>
              <p className="font-mono-tech text-[10px] text-[#A7B3C7]">
                {canUploadMp3
                  ? activeFolderObj
                    ? `Pasta selecionada para upload: ${activeFolderObj.name}`
                    : 'Organize em pastas de categorias e toque diretamente no painel.'
                  : 'Liberação de upload controlada pelo Administrador.'}
              </p>
            </div>

            {canUploadMp3 && (
              <button
                type="button"
                disabled={isUploadingMp3}
                onClick={onOpenCloudUpload}
                className="min-h-[38px] rounded-[10px] bg-[#22E65A] hover:bg-[#3CF06F] disabled:opacity-60 px-3 py-1.5 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#06080C] cursor-pointer whitespace-nowrap"
              >
                <Upload size={14} />
                <span>
                  {isUploadingMp3 ? 'ENVIANDO MP3...' : 'UPLOAD MP3'}
                </span>
              </button>
            )}
          </div>

          {/* Create Folder Form (when allowed by Admin) */}
          {canUploadMp3 && (
            <form
              onSubmit={handleCreateFolderSubmit}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={60}
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nova pasta / categoria (ex: Rock, Viagem, Eletrônica)..."
                className="flex-1 min-w-0 h-9 rounded-lg bg-[#131923] border border-[#283244] focus:border-[#00E5FF] outline-none px-3 text-xs text-[#F2F6FF] placeholder:text-[#69768E]"
              />
              <button
                type="submit"
                disabled={!newFolderName.trim() || isCreatingFolder}
                className="min-h-[36px] rounded-lg bg-[#131923] hover:bg-[#1A2230] disabled:opacity-45 border border-[#00E5FF]/60 px-3 flex items-center gap-1.5 font-orbitron font-bold text-[10px] text-[#00E5FF] cursor-pointer whitespace-nowrap"
              >
                <FolderPlus size={14} />
                <span>CRIAR PASTA</span>
              </button>
            </form>
          )}

          {/* Folder Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectFolderFilter('ALL')}
              className="min-h-[32px] px-2.5 rounded-lg border font-orbitron font-bold text-[9.5px] cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor:
                  selectedFolderFilter === 'ALL' ? '#00E5FF' : '#131923',
                borderColor:
                  selectedFolderFilter === 'ALL' ? '#00E5FF' : '#283244',
                color: selectedFolderFilter === 'ALL' ? '#06080C' : '#A7B3C7',
              }}
            >
              TODAS ({cloudTracks.length})
            </button>

            <button
              type="button"
              onClick={() => onSelectFolderFilter('UNCATEGORIZED')}
              className="min-h-[32px] px-2.5 rounded-lg border font-orbitron font-bold text-[9.5px] cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor:
                  selectedFolderFilter === 'UNCATEGORIZED'
                    ? '#00E5FF'
                    : '#131923',
                borderColor:
                  selectedFolderFilter === 'UNCATEGORIZED'
                    ? '#00E5FF'
                    : '#283244',
                color:
                  selectedFolderFilter === 'UNCATEGORIZED'
                    ? '#06080C'
                    : '#A7B3C7',
              }}
            >
              GERAL ({uncategorizedCount})
            </button>

            {cloudFolders.map((folder) => {
              const count = cloudTracks.filter(
                (t) => t.folderId === folder.id
              ).length;
              const isSelected = selectedFolderFilter === folder.id;
              return (
                <div
                  key={folder.id}
                  className="inline-flex items-center rounded-lg border shrink-0 overflow-hidden"
                  style={{
                    backgroundColor: isSelected ? '#00E5FF' : '#131923',
                    borderColor: isSelected ? '#00E5FF' : '#283244',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectFolderFilter(folder.id)}
                    className="min-h-[32px] px-2.5 font-orbitron font-bold text-[9.5px] cursor-pointer whitespace-nowrap"
                    style={{
                      color: isSelected ? '#06080C' : '#F2F6FF',
                    }}
                  >
                    {folder.name} ({count})
                  </button>
                  {canUploadMp3 && (
                    <button
                      type="button"
                      onClick={() => onDeleteFolder(folder.id)}
                      title={`Remover pasta ${folder.name}`}
                      aria-label={`Remover pasta ${folder.name}`}
                      className="h-[32px] px-1.5 flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100"
                      style={{
                        color: isSelected ? '#06080C' : '#FF4D55',
                      }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Track List */}
          {filteredCloudTracks.length === 0 ? (
            <div className="rounded-lg bg-[#131923]/60 border border-[#283244] px-3 py-4 text-center font-mono-tech text-[11px] text-[#69768E]">
              {canUploadMp3
                ? 'Nenhuma música MP3 nesta categoria ainda. Clique em UPLOAD MP3 para adicionar.'
                : 'Nenhuma música MP3 salva nesta categoria.'}
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] text-[#A7B3C7]">
                  {filteredCloudTracks.length}{' '}
                  {filteredCloudTracks.length === 1
                    ? 'música disponível'
                    : 'músicas disponíveis'}
                </span>
                <button
                  type="button"
                  onClick={() => onPlayCloudTracks(filteredCloudTracks, 0)}
                  className="min-h-[30px] rounded-lg bg-[#E6FF2B]/15 hover:bg-[#E6FF2B]/25 border border-[#E6FF2B]/60 px-2.5 flex items-center gap-1.5 font-orbitron font-bold text-[9.5px] text-[#E6FF2B] cursor-pointer"
                >
                  <Play size={12} />
                  <span>TOCAR PASTA</span>
                </button>
              </div>

              <div className="max-h-[210px] overflow-y-auto flex flex-col gap-1 pr-0.5">
                {filteredCloudTracks.map((track, idx) => {
                  const isActiveTrack =
                    currentTrack?.source === 'cloud' &&
                    currentTrack.id === track.id;
                  const folderName = track.folderId
                    ? cloudFolders.find((f) => f.id === track.folderId)?.name
                    : null;

                  return (
                    <div
                      key={track.id}
                      className="rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors"
                      style={{
                        backgroundColor: isActiveTrack
                          ? 'rgba(0, 229, 255, 0.12)'
                          : '#131923',
                        borderColor: isActiveTrack ? '#00E5FF' : '#283244',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onPlayCloudTracks(filteredCloudTracks, idx)
                        }
                        className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <span
                          className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: isActiveTrack
                              ? '#00E5FF'
                              : '#0C1017',
                            color: isActiveTrack ? '#06080C' : '#E6FF2B',
                          }}
                        >
                          {isActiveTrack && isPlaying ? (
                            <Pause size={13} />
                          ) : (
                            <Play size={13} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-mono-tech text-[11px] text-[#F2F6FF] truncate">
                            {track.title}
                          </p>
                          <p className="font-mono-tech text-[9.5px] text-[#69768E] truncate">
                            {folderName || 'Geral'}
                            {track.fileSizeBytes
                              ? ` · ${formatFileMb(track.fileSizeBytes)}`
                              : ''}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canUploadMp3 && cloudFolders.length > 0 && (
                          <select
                            aria-label={`Pasta da música ${track.title}`}
                            value={track.folderId ?? ''}
                            onChange={(e) =>
                              onMoveTrackToFolder(
                                track.id,
                                e.target.value ? e.target.value : null
                              )
                            }
                            className="h-7 max-w-[115px] rounded-md bg-[#090C12] border border-[#283244] px-1.5 font-mono-tech text-[10px] text-[#A7B3C7] outline-none cursor-pointer"
                          >
                            <option value="">Geral</option>
                            {cloudFolders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                          </select>
                        )}

                        {canUploadMp3 && (
                          <button
                            type="button"
                            onClick={() => onDeleteCloudTrack(track.id)}
                            title="Excluir MP3"
                            aria-label={`Excluir ${track.title}`}
                            className="w-7 h-7 rounded-md bg-[#090C12] border border-[#283244] hover:border-[#FF1E27] flex items-center justify-center text-[#FF4D55] cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
