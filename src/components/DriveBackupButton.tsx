import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Loader2,
  X,
} from 'lucide-react';
import { Language, MemberProfile } from '../types';
import { t } from '../utils/translations';
import {
  backupAllMemberPhotosToDrive,
  collectDriveBackupTasks,
  DriveBackupProgress,
  DriveBackupSummary,
} from '../utils/driveBackup';

interface DriveBackupButtonProps {
  lang: Language;
  members: MemberProfile[];
  onStatusChange?: (status: React.ReactNode | null) => void;
  compact?: boolean;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function localizeNum(n: number, lang: Language): string {
  const s = String(n);
  return lang === 'bn' ? s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]) : s;
}

export const DriveBackupButton: React.FC<DriveBackupButtonProps> = ({
  lang,
  members,
  compact = false,
}) => {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<DriveBackupProgress | null>(null);
  const [summary, setSummary] = useState<DriveBackupSummary | null>(null);
  const [emptyNotice, setEmptyNotice] = useState(false);

  const taskCount = useMemo(
    () => collectDriveBackupTasks(members).length,
    [members]
  );

  const handleStartBackup = async () => {
    if (running) return;
    setSummary(null);
    setEmptyNotice(false);

    if (taskCount === 0) {
      setEmptyNotice(true);
      return;
    }

    setRunning(true);
    setProgress({
      current: 0,
      total: taskCount,
      synced: 0,
      skipped: 0,
      memberName: '',
      photoType: 'single',
    });

    try {
      const result = await backupAllMemberPhotosToDrive(members, (next) => {
        setProgress(next);
      });
      setSummary(result);
    } finally {
      setRunning(false);
      setProgress(null);
    }
  };

  const percent =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 0;

  return (
    <div className={compact ? 'inline-flex flex-col items-stretch sm:items-end gap-2' : 'flex flex-col items-stretch sm:items-end gap-2'}>
      <button
        type="button"
        disabled={running}
        onClick={() => void handleStartBackup()}
        title={t(
          lang,
          'সকল সদস্যের একক ও পারিবারিক ছবি Google Drive-এ ব্যাকআপ করুন',
          'Sync all single and family photos to Google Drive folders'
        )}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#0F294A]/25 bg-white hover:bg-slate-50 text-[#0F294A] text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed shrink-0 whitespace-nowrap"
      >
        {running ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#116530] shrink-0" />
        ) : (
          <CloudUpload className="w-4 h-4 text-[#116530] shrink-0" />
        )}
        <span>
          {running
            ? t(
                lang,
                `ব্যাকআপ হচ্ছে (${localizeNum(progress?.current || 0, lang)}/${localizeNum(progress?.total || taskCount, lang)})`,
                `Backing up (${progress?.current || 0}/${progress?.total || taskCount})`
              )
            : t(lang, 'সব ছবি Drive-এ ব্যাকআপ করুন', 'Backup All Photos to Drive')}
        </span>
      </button>

      {running && progress && (
        <div className="w-full sm:w-72 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-left">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-700">
            <span className="truncate">
              {progress.memberName
                ? `${progress.memberName} (${
                    progress.photoType === 'single'
                      ? t(lang, 'একক ছবি', 'Single')
                      : t(lang, 'পরিবার', 'Family')
                  })`
                : t(lang, 'প্রস্তুত হচ্ছে...', 'Preparing...')}
            </span>
            <span className="tabular-nums font-bold text-[#116530] shrink-0">
              {localizeNum(percent, lang)}%
            </span>
          </div>
          <progress
            value={percent}
            max={100}
            aria-label={t(lang, 'ব্যাকআপ অগ্রগতি', 'Backup progress')}
            className="h-2 w-full overflow-hidden rounded-full bg-slate-200 [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-[#116530] [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:transition-all [&::-moz-progress-bar]:bg-[#116530]"
          />
        </div>
      )}

      {summary && !running && (
        <div className="w-full sm:max-w-sm rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-[#116530] shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 leading-relaxed">
            <p className="font-semibold">
              {t(
                lang,
                `${localizeNum(summary.synced, lang)}টি ছবি Google Drive-এ ব্যাকআপ হয়েছে`,
                `${summary.synced} photos backed up to Google Drive`
              )}
            </p>
            <p className="text-[11px] text-emerald-800 mt-0.5">
              {t(
                lang,
                `একক: ${localizeNum(summary.singleSynced, lang)} · পরিবার: ${localizeNum(summary.familySynced, lang)}${
                  summary.skipped > 0 ? ` · বাদ পড়েছে: ${localizeNum(summary.skipped, lang)}` : ''
                }`,
                `Single: ${summary.singleSynced} · Family: ${summary.familySynced}${
                  summary.skipped > 0 ? ` · Skipped: ${summary.skipped}` : ''
                }`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSummary(null)}
            aria-label={t(lang, 'বন্ধ করুন', 'Dismiss')}
            className="p-0.5 text-emerald-700 hover:text-emerald-950 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {emptyNotice && !running && (
        <div className="w-full sm:max-w-sm rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 flex items-center gap-2 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="flex-1">
            {t(
              lang,
              'ব্যাকআপ করার মতো কোনো একক বা পারিবারিক ছবি পাওয়া যায়নি।',
              'No single or family photos found to back up.'
            )}
          </span>
          <button
            type="button"
            onClick={() => setEmptyNotice(false)}
            aria-label={t(lang, 'বন্ধ করুন', 'Dismiss')}
            className="p-0.5 text-amber-700 hover:text-amber-950 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
