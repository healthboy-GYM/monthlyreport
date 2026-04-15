import { FileType } from './types';

export interface GuideInfo {
  text: string;
  images: string[];
}

export const guides: Partial<Record<FileType, GuideInfo>> = {};
