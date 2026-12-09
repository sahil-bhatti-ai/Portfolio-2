import { OG_SIZE, ogImage } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = 'Bookshelf — books Sahil Bhatti has read, rated and noted';

export default function Image() {
  return ogImage({ title: 'Bookshelf: books I’ve read, rated and noted', label: 'Bookshelf' });
}
