import dimensions from './geometry.json';
export const hardware = dimensions;
export const percentX = (n: number) => `${n / hardware.viewBox.width * 100}%`;
export const percentY = (n: number) => `${n / hardware.viewBox.height * 100}%`;
