import * as migration_20261102_204600_initial from './20261102_204600_initial';

export const migrations = [
  {
    up: migration_20261102_204600_initial.up,
    down: migration_20261102_204600_initial.down,
    name: '20261102_204600_initial'
  },
];
