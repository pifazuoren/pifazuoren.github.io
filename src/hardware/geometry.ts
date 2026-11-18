import dimensions from './geometry.json';
export type MacintoshView = 'overview' | 'close-up' | 'focus';
export const hardware = dimensions;
export const percentX = (n: number) => `${n / hardware.viewBox.width * 100}%`;
export const percentY = (n: number) => `${n / hardware.viewBox.height * 100}%`;
