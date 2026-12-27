import { Guide } from '../Guide';

export const metadata = {
  title: 'Private guide',
  robots: { index: false, follow: false, noarchive: true },
};

export default function Page() {
  return <Guide section="nutrition" />;
}
