import React from 'react';
import {
  BuiltInOptionalFieldKey,
  CustomProfileField,
  Language,
  MemberChamber,
} from '../types';
import {
  BUILT_IN_OPTIONAL_FIELDS,
  getOrderedOptionalFields,
  requestSmartTranslation,
  t,
} from '../utils/translations';
import { BilingualOptionalField } from './BilingualOptionalField';
import { ChambersEditor } from './ChambersEditor';
import {
  detectRepeatableChildKind,
  RepeatableNameField,
  resolveRepeatableNamePair,
} from './RepeatableNameField';

type TextBuiltInOptionalFieldKey = Exclude<BuiltInOptionalFieldKey, 'chambers'>;

export interface OptionalFieldsState {
  designation: string;
  designationEn: string;
  spouseName: string;
  spouseNameEn: string;
  sonName: string;
  sonNameEn: string;
  daughterName: string;
  daughterNameEn: string;
  customValues: Record<string, string>;
  customValuesEn: Record<string, string>;
}

export type TranslatePromiseCache = React.MutableRefObject<
  Record<string, { source: string; promise: Promise<string> }>
>;

export async function translateKeyIfBlank(
  cacheRef: TranslatePromiseCache,
  cacheKey: string,
  bnSource: string
): Promise<string> {
  const trimmed = bnSource.trim();
  if (!trimmed) return '';
  const cached = cacheRef.current[cacheKey];
  if (cached && cached.source === trimmed) {
    return cached.promise;
  }
  const promise = requestSmartTranslation(trimmed, 'bn', 'en').then((res) => res.trim());
  cacheRef.current[cacheKey] = { source: trimmed, promise };
  try {
    return await promise;
  } finally {
    if (cacheRef.current[cacheKey]?.promise === promise) {
      delete cacheRef.current[cacheKey];
    }
  }
}

export async function resolveOptionalFieldsBeforeSave(
  cacheRef: TranslatePromiseCache,
  values: OptionalFieldsState,
  hiddenBuiltInFields: BuiltInOptionalFieldKey[],
  customFields: CustomProfileField[]
): Promise<{
  designation: string;
  designationEn: string;
  spouseName: string;
  spouseNameEn: string;
  sonName: string;
  sonNameEn: string;
  daughterName: string;
  daughterNameEn: string;
  customFields: Record<string, string>;
  customFieldsEn: Record<string, string>;
}> {
  const hiddenSet = new Set(hiddenBuiltInFields);

  const builtInResult: Record<TextBuiltInOptionalFieldKey, { bn: string; en: string }> = {
    designation: { bn: values.designation.trim(), en: values.designationEn.trim() },
    spouseName: { bn: values.spouseName.trim(), en: values.spouseNameEn.trim() },
    sonName: { bn: values.sonName.trim(), en: values.sonNameEn.trim() },
    daughterName: { bn: values.daughterName.trim(), en: values.daughterNameEn.trim() },
  };

  await Promise.all(
    BUILT_IN_OPTIONAL_FIELDS.map(async (meta) => {
      if (meta.key === 'chambers' || hiddenSet.has(meta.key)) return;
      const entry = builtInResult[meta.key];
      if (meta.key === 'sonName' || meta.key === 'daughterName') {
        const resolved = await resolveRepeatableNamePair(
          cacheRef,
          `builtin:${meta.key}`,
          entry.bn,
          entry.en
        );
        entry.bn = resolved.bn;
        entry.en = resolved.en;
        return;
      }
      if (entry.bn && !entry.en) {
        try {
          entry.en = await translateKeyIfBlank(cacheRef, `builtin:${meta.key}`, entry.bn);
        } catch {
          // Keep English empty rather than blocking member save
        }
      }
    })
  );

  const cleanedCustom: Record<string, string> = {};
  const cleanedCustomEn: Record<string, string> = {};

  await Promise.all(
    customFields.map(async (field) => {
      const bn = (values.customValues[field.id] || '').trim();
      let en = (values.customValuesEn[field.id] || '').trim();
      if (detectRepeatableChildKind(field)) {
        const resolved = await resolveRepeatableNamePair(
          cacheRef,
          `custom:${field.id}`,
          bn,
          en
        );
        if (resolved.bn) cleanedCustom[field.id] = resolved.bn;
        if (resolved.en) cleanedCustomEn[field.id] = resolved.en;
        return;
      }
      if (bn) cleanedCustom[field.id] = bn;
      if (field.type === 'number' || field.type === 'date') {
        if (bn) cleanedCustomEn[field.id] = bn;
        return;
      }
      if (bn && !en) {
        try {
          en = await translateKeyIfBlank(cacheRef, `custom:${field.id}`, bn);
        } catch {
          // Keep English empty rather than blocking member save
        }
      }
      if (en) cleanedCustomEn[field.id] = en;
    })
  );

  return {
    designation: builtInResult.designation.bn,
    designationEn: builtInResult.designation.en,
    spouseName: builtInResult.spouseName.bn,
    spouseNameEn: builtInResult.spouseName.en,
    sonName: builtInResult.sonName.bn,
    sonNameEn: builtInResult.sonName.en,
    daughterName: builtInResult.daughterName.bn,
    daughterNameEn: builtInResult.daughterName.en,
    customFields: cleanedCustom,
    customFieldsEn: cleanedCustomEn,
  };
}

interface OptionalFieldsSectionProps {
  lang: Language;
  hiddenBuiltInFields: BuiltInOptionalFieldKey[];
  customFields: CustomProfileField[];
  optionalFieldOrder?: string[];
  builtInFieldLabels?: Record<string, { labelBn: string; labelEn: string }>;
  values: OptionalFieldsState;
  cacheRef: TranslatePromiseCache;
  onChangeBuiltIn: (
    key: BuiltInOptionalFieldKey,
    langKey: 'bn' | 'en',
    val: string,
    onlyIfEmpty?: boolean
  ) => void;
  onChangeCustom: (
    fieldId: string,
    langKey: 'bn' | 'en',
    val: string,
    onlyIfEmpty?: boolean
  ) => void;
  profession?: string;
  chambers?: MemberChamber[];
  onChangeChambers?: React.Dispatch<React.SetStateAction<MemberChamber[]>>;
  inputClassName?: string;
}

export const OptionalFieldsSection: React.FC<OptionalFieldsSectionProps> = ({
  lang,
  hiddenBuiltInFields,
  customFields,
  optionalFieldOrder = [],
  builtInFieldLabels = {},
  values,
  cacheRef,
  onChangeBuiltIn,
  onChangeCustom,
  profession = '',
  chambers,
  onChangeChambers,
  inputClassName,
}) => {
  const orderedFields = getOrderedOptionalFields(
    hiddenBuiltInFields,
    customFields,
    optionalFieldOrder,
    builtInFieldLabels
  );

  if (orderedFields.length === 0) {
    return null;
  }

  const getBuiltInPair = (key: TextBuiltInOptionalFieldKey) => {
    switch (key) {
      case 'designation':
        return { bn: values.designation, en: values.designationEn };
      case 'spouseName':
        return { bn: values.spouseName, en: values.spouseNameEn };
      case 'sonName':
        return { bn: values.sonName, en: values.sonNameEn };
      case 'daughterName':
        return { bn: values.daughterName, en: values.daughterNameEn };
    }
  };

  const handleBlurBuiltIn = async (key: TextBuiltInOptionalFieldKey, bnVal: string) => {
    const pair = getBuiltInPair(key);
    if (!bnVal.trim() || pair.en.trim()) return;
    try {
      const translated = await translateKeyIfBlank(cacheRef, `builtin:${key}`, bnVal);
      if (translated) {
        onChangeBuiltIn(key, 'en', translated, true);
      }
    } catch {
      // Handled gracefully on submit if user clicks Save
    }
  };

  const handleBlurCustom = async (fieldId: string, bnVal: string) => {
    if (!bnVal.trim() || (values.customValuesEn[fieldId] || '').trim()) return;
    try {
      const translated = await translateKeyIfBlank(cacheRef, `custom:${fieldId}`, bnVal);
      if (translated) {
        onChangeCustom(fieldId, 'en', translated, true);
      }
    } catch {
      // Handled gracefully on submit if user clicks Save
    }
  };

  return (
    <div className="pt-4 border-t border-slate-200 space-y-3.5">
      <h3 className="text-sm font-semibold text-[#7A1C24]">
        {t(
          lang,
          'পদবী, পারিবারিক ও অতিরিক্ত ঐচ্ছিক তথ্য',
          'Designation, Family & Additional Optional Details'
        )}
      </h3>
      <div className="space-y-3">
        {orderedFields.map((field) => {
          if (field.isBuiltIn && field.builtInKey === 'chambers') {
            if (!onChangeChambers || !chambers) return null;
            return (
              <ChambersEditor
                key={field.id}
                lang={lang}
                profession={profession}
                chambers={chambers}
                cacheRef={cacheRef}
                onChange={onChangeChambers}
                labelBn={field.labelBn}
                labelEn={field.labelEn}
              />
            );
          }

          if (field.isBuiltIn && field.builtInKey && field.builtInKey !== 'chambers') {
            const key = field.builtInKey;
            const pair = getBuiltInPair(key);
            const childKind = detectRepeatableChildKind(field);
            if (childKind) {
              const isSon = childKind === 'son';
              return (
                <RepeatableNameField
                  key={field.id}
                  lang={lang}
                  labelBn={field.labelBn}
                  labelEn={field.labelEn}
                  itemLabelBn={isSon ? 'পুত্র' : 'কন্যা'}
                  itemLabelEn={isSon ? 'Son' : 'Daughter'}
                  addLabelBn={isSon ? 'আরও পুত্র যোগ করুন' : 'আরও কন্যা যোগ করুন'}
                  addLabelEn={isSon ? 'Add Another Son' : 'Add Another Daughter'}
                  valueBn={pair.bn}
                  valueEn={pair.en}
                  placeholderBn={field.placeholderBn}
                  placeholderEn={field.placeholderEn}
                  inputClassName={inputClassName}
                  cacheRef={cacheRef}
                  cacheKeyPrefix={`builtin:${key}`}
                  onChangeBn={(val) => onChangeBuiltIn(key, 'bn', val)}
                  onChangeEn={(val) => onChangeBuiltIn(key, 'en', val)}
                />
              );
            }
            return (
              <BilingualOptionalField
                key={field.id}
                labelBn={field.labelBn}
                labelEn={field.labelEn}
                type="text"
                valueBn={pair.bn}
                valueEn={pair.en}
                placeholderBn={field.placeholderBn}
                placeholderEn={field.placeholderEn}
                inputClassName={inputClassName}
                onChangeBn={(val) => onChangeBuiltIn(key, 'bn', val)}
                onChangeEn={(val) => onChangeBuiltIn(key, 'en', val)}
                onBlurTranslate={(val) => void handleBlurBuiltIn(key, val)}
              />
            );
          }

          const customChildKind = detectRepeatableChildKind(field);
          if (customChildKind) {
            const isSon = customChildKind === 'son';
            return (
              <RepeatableNameField
                key={field.id}
                lang={lang}
                labelBn={field.labelBn}
                labelEn={field.labelEn}
                itemLabelBn={isSon ? 'পুত্র' : 'কন্যা'}
                itemLabelEn={isSon ? 'Son' : 'Daughter'}
                addLabelBn={isSon ? 'আরও পুত্র যোগ করুন' : 'আরও কন্যা যোগ করুন'}
                addLabelEn={isSon ? 'Add Another Son' : 'Add Another Daughter'}
                valueBn={values.customValues[field.id] || ''}
                valueEn={values.customValuesEn[field.id] || ''}
                inputClassName={inputClassName}
                cacheRef={cacheRef}
                cacheKeyPrefix={`custom:${field.id}`}
                onChangeBn={(val) => onChangeCustom(field.id, 'bn', val)}
                onChangeEn={(val) => onChangeCustom(field.id, 'en', val)}
              />
            );
          }

          return (
            <BilingualOptionalField
              key={field.id}
              labelBn={field.labelBn}
              labelEn={field.labelEn}
              type={field.type}
              valueBn={values.customValues[field.id] || ''}
              valueEn={values.customValuesEn[field.id] || ''}
              inputClassName={inputClassName}
              onChangeBn={(val) => onChangeCustom(field.id, 'bn', val)}
              onChangeEn={(val) => onChangeCustom(field.id, 'en', val)}
              onBlurTranslate={(val) => void handleBlurCustom(field.id, val)}
            />
          );
        })}
      </div>
    </div>
  );
};
