import * as migration_20261102_204600_initial from './20261102_204600_initial';
import * as migration_20261103_034106_admin_restaurateurs from './20261103_034106_admin_restaurateurs';

export const migrations = [
  {
    up: migration_20261102_204600_initial.up,
    down: migration_20261102_204600_initial.down,
    name: '20261102_204600_initial',
  },
  {
    up: migration_20261103_034106_admin_restaurateurs.up,
    down: migration_20261103_034106_admin_restaurateurs.down,
    name: '20261103_034106_admin_restaurateurs'
  },
];
