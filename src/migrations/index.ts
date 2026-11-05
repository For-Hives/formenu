import * as migration_20261102_204600_initial from './20261102_204600_initial';
import * as migration_20261103_034106_admin_restaurateurs from './20261103_034106_admin_restaurateurs';
import * as migration_20261103_171551_liste_publique from './20261103_171551_liste_publique';
import * as migration_20261103_183643_stockage_s3_colonnes from './20261103_183643_stockage_s3_colonnes';
import * as migration_20261105_155147_changement_email from './20261105_155147_changement_email';

export const migrations = [
  {
    up: migration_20261102_204600_initial.up,
    down: migration_20261102_204600_initial.down,
    name: '20261102_204600_initial',
  },
  {
    up: migration_20261103_034106_admin_restaurateurs.up,
    down: migration_20261103_034106_admin_restaurateurs.down,
    name: '20261103_034106_admin_restaurateurs',
  },
  {
    up: migration_20261103_171551_liste_publique.up,
    down: migration_20261103_171551_liste_publique.down,
    name: '20261103_171551_liste_publique',
  },
  {
    up: migration_20261103_183643_stockage_s3_colonnes.up,
    down: migration_20261103_183643_stockage_s3_colonnes.down,
    name: '20261103_183643_stockage_s3_colonnes',
  },
  {
    up: migration_20261105_155147_changement_email.up,
    down: migration_20261105_155147_changement_email.down,
    name: '20261105_155147_changement_email'
  },
];
