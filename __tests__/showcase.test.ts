import { showcaseApps } from '@/lib/showcase';

describe('showcase apps for the "Alvorada blocks…" screen', () => {
  const apps = [{ id: 'com.whatsapp' }, { id: 'com.bank' }, { id: 'com.google.android.youtube' }, { id: 'com.instagram.android' }, { id: 'com.zhiliaoapp.musically' }, { id: 'com.facebook.katana' }];
  it('picks known distractions the user really has, feeds first, at most four', () => {
    expect(showcaseApps(apps).map((a) => a.id)).toEqual(['com.instagram.android', 'com.zhiliaoapp.musically', 'com.google.android.youtube', 'com.facebook.katana']);
  });
  it('never shows apps that are not distractions, and nothing when none are installed', () => {
    expect(showcaseApps([{ id: 'com.bank' }])).toEqual([]);
    expect(showcaseApps(apps, 2)).toHaveLength(2);
  });
});
