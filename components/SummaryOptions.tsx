import React from 'react';
import { SummaryLength } from '../types';
import { LANGUAGES } from '../constants';

interface SummaryOptionsProps {
  summaryLength: SummaryLength;
  setSummaryLength: (length: SummaryLength) => void;
  outputLanguage: string;
  setOutputLanguage: (lang: string) => void;
  disabled: boolean;
}

export const SummaryOptions: React.FC<SummaryOptionsProps> = ({
  summaryLength,
  setSummaryLength,
  outputLanguage,
  setOutputLanguage,
  disabled,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label htmlFor="summary-length" className="block mb-2 text-sm font-medium text-slate-600">
          Độ dài tóm tắt
        </label>
        <select
          id="summary-length"
          value={summaryLength}
          onChange={(e) => setSummaryLength(e.target.value as SummaryLength)}
          disabled={disabled}
          className="bg-white border border-slate-300 text-slate-800 text-sm rounded-lg focus:ring-sky-500 focus:border-sky-500 block w-full p-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <option value={SummaryLength.SHORT}>Ngắn</option>
          <option value={SummaryLength.MEDIUM}>Trung bình</option>
          <option value={SummaryLength.LONG}>Dài</option>
        </select>
      </div>
      <div>
        <label htmlFor="output-language" className="block mb-2 text-sm font-medium text-slate-600">
          Ngôn ngữ đầu ra
        </label>
        <select
          id="output-language"
          value={outputLanguage}
          onChange={(e) => setOutputLanguage(e.target.value)}
          disabled={disabled}
          className="bg-white border border-slate-300 text-slate-800 text-sm rounded-lg focus:ring-sky-500 focus:border-sky-500 block w-full p-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};