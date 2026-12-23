// What crystals buy: permanent upgrades (a skill tree) and one-use boosts (a shop).

// `at` places the star: percent across the tree, then row. `needs` lists the stars that must be
// owned first. `gives` is read by bonuses() below. Numbers ending up in *Rate multiply together,
// the others add up.
export const UPGRADES = {
  doors: { name: 'Strong doors', text: '4 more lives, except on Nightmare', cost: 8, at: [17, 1], needs: [], icon: 'heart', gives: { lives: 4 } },
  walls: { name: 'Thick walls', text: '4 more lives, except on Nightmare', cost: 24, at: [8.5, 2], needs: ['doors'], icon: 'heart', gives: { lives: 4 } },
  gate: { name: 'Iron gate', text: '8 more lives, except on Nightmare', cost: 55, at: [8.5, 3], needs: ['walls'], icon: 'heart', gives: { lives: 8 } },
  sticky: { name: 'Sticky tar', text: 'Tar slows zombies for 20% longer', cost: 20, at: [25.5, 2], needs: ['doors'], icon: 'drop', gives: { tarTimeRate: 1.2 } },
  deep: { name: 'Deep tar', text: 'Tar covers 15% more ground', cost: 45, at: [25.5, 3], needs: ['sticky'], icon: 'drop', gives: { tarSplashRate: 1.15 } },
  chill: { name: 'Grave chill', text: 'All zombies walk 3% slower', cost: 90, at: [17, 4], needs: ['gate', 'deep'], icon: 'clock', gives: { zombieSpeedRate: 0.97 } },

  aim: { name: 'Steady aim', text: 'Gunners do 7% more damage', cost: 10, at: [50, 1], needs: [], icon: 'aim', gives: { gunnerDamageRate: 1.07 } },
  shells: { name: 'Big shells', text: 'Mortar blasts are 10% wider', cost: 22, at: [41.5, 2], needs: ['aim'], icon: 'shell', gives: { mortarSplashRate: 1.1 } },
  heavy: { name: 'Heavy shells', text: 'Mortars do 15% more damage', cost: 45, at: [41.5, 3], needs: ['shells'], icon: 'shell', gives: { mortarDamageRate: 1.15 } },
  sights: { name: 'Long sights', text: 'Gunners reach 7% further', cost: 28, at: [58.5, 2], needs: ['aim'], icon: 'aim', gives: { gunnerRangeRate: 1.07 } },
  drones: { name: 'Drone guns', text: 'Drones do 5% more damage', cost: 50, at: [58.5, 3], needs: ['sights'], icon: 'drone', gives: { droneDamageRate: 1.05 } },
  crew: { name: 'Veteran crew', text: 'All towers do 7% more damage', cost: 110, at: [50, 4], needs: ['heavy', 'drones'], icon: 'star', gives: { damageRate: 1.07 } },

  savings: { name: 'Savings', text: 'Start with 20 more gold', cost: 8, at: [83, 1], needs: [], icon: 'coin', gives: { gold: 20 } },
  haggle: { name: 'Haggling', text: 'Placing towers costs 4% less', cost: 26, at: [74.5, 2], needs: ['savings'], icon: 'coin', gives: { placeRate: 0.96 } },
  nest: { name: 'Nest egg', text: 'Start with 35 more gold', cost: 45, at: [74.5, 3], needs: ['haggle'], icon: 'coin', gives: { gold: 35 } },
  veins: { name: 'Rich veins', text: 'Gold mines pay 15% more', cost: 24, at: [91.5, 2], needs: ['savings'], icon: 'pick', gives: { mineRate: 1.15 } },
  eye: { name: 'Crystal eye', text: '1 more crystal for every wave beaten', cost: 60, at: [91.5, 3], needs: ['veins'], icon: 'crystal', gives: { crystals: 1 } },
  smith: { name: 'Master smith', text: 'Upgrading towers costs 7% less', cost: 90, at: [83, 4], needs: ['nest', 'eye'], icon: 'star', gives: { upgradeRate: 0.93 } },
};

// Boosts are used up. During a game, each kind can be used once per wave.
export const BOOSTS = {
  repair: { name: 'Repair kit', text: 'Wins back up to 5 lost lives', cost: 4, lives: 5 },
  crate: { name: 'Gold crate', text: 'Adds 150 gold on the spot', cost: 5, gold: 150 },
  freeze: { name: 'Deep freeze', text: 'Stops every zombie for 5 seconds. Bosses only slow to half speed', cost: 6, seconds: 5, bossPace: 0.5 },
  overdrive: { name: 'Overdrive', text: 'Every tower shoots twice as fast for 15 seconds', cost: 8, seconds: 15, rate: 2 },
  strike: { name: 'Air strike', text: 'Takes half the full health off every zombie on the map, and a tenth off bosses', cost: 8, share: 0.5, bossShare: 0.1 },
};

export function bonuses(owned = []) {
  const total = {
    lives: 0, gold: 0, crystals: 0,
    placeRate: 1, upgradeRate: 1, mineRate: 1, zombieSpeedRate: 1, damageRate: 1,
    gunnerDamageRate: 1, gunnerRangeRate: 1, mortarDamageRate: 1, mortarSplashRate: 1,
    tarTimeRate: 1, tarSplashRate: 1, droneDamageRate: 1,
  };
  for (const id of owned) {
    for (const [key, value] of Object.entries(UPGRADES[id]?.gives ?? {})) {
      if (key.endsWith('Rate')) total[key] *= value; else total[key] += value;
    }
  }
  return total;
}

export const unlocked = (id, owned) => UPGRADES[id].needs.every(n => owned.includes(n));
