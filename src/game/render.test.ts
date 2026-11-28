import { describe, expect, it } from 'vitest';
import { DT } from '../sim/config';
import { Sim } from '../sim/sim';
import { ANIMS, AVAILABLE_STRIPS, resolveEntityTexture } from './render';

const LOADED = new Set(AVAILABLE_STRIPS.map((s) => s.key));
const anim = (key: string) => ANIMS.find((a) => a.key === key);

describe('p2: анимации по посока', () => {
  it('нагоре (ul, walk) → walk_dl с гръб, всички 4 кадъра', () => {
    expect(resolveEntityTexture('p2', 'walk', 'ul', LOADED)).toEqual({ textureKey: 'p2_walk_dl', flipX: false, animKey: 'p2_walk_dl_anim' });
    expect(anim('p2_walk_dl_anim')).toMatchObject({ texture: 'p2_walk_dl', frames: [0, 1, 2, 3] });
  });

  it('телефон → само кадър 3 от phone_dl', () => {
    expect(resolveEntityTexture('p2', 'phone', 'ul', LOADED)).toMatchObject({ textureKey: 'p2_phone_dl', animKey: 'p2_phone_call' });
    expect(anim('p2_phone_call')).toMatchObject({ texture: 'p2_phone_dl', frames: [3] });
  });

  it('надолу (dr, walk) → кадри 0–2 от phone_dl с лице, огледално', () => {
    expect(resolveEntityTexture('p2', 'walk', 'dr', LOADED)).toEqual({ textureKey: 'p2_phone_dl', flipX: true, animKey: 'p2_walk_front' });
    expect(anim('p2_walk_front')).toMatchObject({ texture: 'p2_phone_dl', frames: [0, 1, 2] });
  });

  it('разговор → кадър 0 от phone_dl, без анимация', () => {
    expect(resolveEntityTexture('p2', 'talk', 'dr', LOADED)).toMatchObject({ textureKey: 'p2_phone_dl', animKey: 'p2_talk' });
    expect(anim('p2_talk')).toMatchObject({ frames: [0] });
  });

  it('няма обща анимация по всичките 4 кадъра на phone_dl (ходене + телефон)', () => {
    expect(anim('p2_phone_dl_anim')).toBeUndefined();
  });

  it('другите герои не се променят', () => {
    expect(resolveEntityTexture('p1', 'walk', 'dr', LOADED)).toEqual({ textureKey: 'p1_walk_dl', flipX: true, animKey: 'p1_walk_dl_anim' });
    expect(resolveEntityTexture('p1', 'sit', 'dl', LOADED)).toEqual({ textureKey: 'p1_sit_dl', flipX: false, animKey: null });
  });

  it('при нормално пускане: гръб нагоре, телефон, после с лице надолу от около 19.5 сек.', () => {
    const sim = new Sim();
    const seen: { t: number; anim: string | null }[] = [];
    for (let tick = 0; tick < 30 / DT; tick++) {
      sim.step();
      const state = sim.state();
      const p2 = state.entities.find((e) => e.id === 'p2')!;
      const { animKey } = resolveEntityTexture('p2', p2.anim, p2.dir, LOADED);
      if (seen.at(-1)?.anim !== animKey) seen.push({ t: state.t, anim: animKey });
    }
    expect(seen.map((s) => s.anim)).toEqual(['p2_walk_dl_anim', 'p2_phone_call', 'p2_walk_front']);
    const down = seen[2].t;
    expect(down).toBeGreaterThanOrEqual(19.5);
    expect(down).toBeLessThanOrEqual(20.5);
  });
});
