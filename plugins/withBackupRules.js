// Config plugin: keep the native lock state out of Android backups and device transfers.
// AsyncStorage (streak, settings) still backs up so a new phone keeps the habit, but the SharedPreferences that hold
// the lock window, blocked package names and widget data are device-specific and are excluded, so a restore never
// arrives with a stale lock or another device's app list.
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const EXCLUDED = ['bibleblocker.xml', 'bibleblocker_widget.xml'];

const fullBackup = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
${EXCLUDED.map((f) => `  <exclude domain="sharedpref" path="${f}" />`).join('\n')}
</full-backup-content>
`;

const extraction = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
${EXCLUDED.map((f) => `    <exclude domain="sharedpref" path="${f}" />`).join('\n')}
  </cloud-backup>
  <device-transfer>
${EXCLUDED.map((f) => `    <exclude domain="sharedpref" path="${f}" />`).join('\n')}
  </device-transfer>
</data-extraction-rules>
`;

module.exports = function withBackupRules(config) {
  config = withDangerousMod(config, ['android', async (c) => {
    const dir = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'alvorada_backup_rules.xml'), fullBackup);
    fs.writeFileSync(path.join(dir, 'alvorada_data_extraction_rules.xml'), extraction);
    return c;
  }]);
  return withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application?.[0];
    if (app) {
      app.$['android:fullBackupContent'] = '@xml/alvorada_backup_rules';
      app.$['android:dataExtractionRules'] = '@xml/alvorada_data_extraction_rules';
    }
    return c;
  });
};
