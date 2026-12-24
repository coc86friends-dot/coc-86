import React from 'react';
import { CustomFieldType } from '../types';
import { TranslateButton } from './PWAInstallBanner';

interface BilingualOptionalFieldProps {
  labelBn: string;
  labelEn: string;
  type?: CustomFieldType;
  valueBn: string;
  valueEn: string;
  onChangeBn: (val: string) => void;
  onChangeEn: (val: string) => void;
  onBlurTranslate: (bnValue: string) => void;
  placeholderBn?: string;
  placeholderEn?: string;
  className?: string;
  inputClassName?: string;
}

export const BilingualOptionalField: React.FC<BilingualOptionalFieldProps> = ({
  labelBn,
  labelEn,
  type = 'text',
  valueBn,
  valueEn,
  onChangeBn,
  onChangeEn,
  onBlurTranslate,
  placeholderBn,
  placeholderEn,
  className = '',
  inputClassName = 'w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#116530]',
}) => {
  if (type === 'date' || type === 'number') {
    return (
      <div className={className}>
        <label className="block text-sm font-semibold text-slate-700 mb-1.5">
          {labelBn}
          {labelEn ? ` (${labelEn})` : ''}
        </label>
        <input
          type={type}
          value={valueBn}
          onChange={(e) => {
            onChangeBn(e.target.value);
            onChangeEn(e.target.value);
          }}
          className={inputClassName}
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5 ${className}`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="flex items-end min-h-[28px] mb-1">
            <label className="block text-xs font-semibold text-slate-700">
              {labelBn} (বাংলা)
            </label>
          </div>
          <input
            type="text"
            value={valueBn}
            onChange={(e) => onChangeBn(e.target.value)}
            onBlur={() => onBlurTranslate(valueBn)}
            placeholder={placeholderBn || `${labelBn}...`}
            className={inputClassName}
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 min-h-[28px] mb-1">
            <label className="block text-xs font-semibold text-slate-700 truncate">
              {labelEn || labelBn} (English)
            </label>
            <TranslateButton
              sourceText={valueBn}
              sourceLang="bn"
              targetLang="en"
              onTranslated={onChangeEn}
            />
          </div>
          <input
            type="text"
            value={valueEn}
            onChange={(e) => onChangeEn(e.target.value)}
            placeholder={placeholderEn || `${labelEn || labelBn}...`}
            className={inputClassName}
          />
        </div>
      </div>
    </div>
  );
};
