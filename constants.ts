import { SummaryLength } from "./types";

export const LANGUAGES = [
  'Tiếng Việt', 'Tiếng Anh', 'Tiếng Tây Ban Nha', 'Tiếng Pháp', 'Tiếng Đức', 'Tiếng Trung (Giản thể)', 'Tiếng Nhật', 'Tiếng Hàn', 'Tiếng Nga', 'Tiếng Ả Rập',
];

export const SUMMARY_LENGTH_PROMPT: Record<SummaryLength, string> = {
  [SummaryLength.SHORT]: 'một đoạn văn ngắn gọn, súc tích',
  [SummaryLength.MEDIUM]: 'khoảng 3-4 gạch đầu dòng chính hoặc một đoạn văn dài trung bình',
  [SummaryLength.LONG]: 'một bản tóm tắt chi tiết với nhiều đoạn văn bao gồm tất cả các chủ đề chính',
};