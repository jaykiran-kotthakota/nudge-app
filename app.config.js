// APP_VARIANT=dev builds a side-by-side "(Dev)" app that loads JS live from Metro,
// so it never conflicts with the EAS-signed release install on the same phone.
module.exports = ({ config }) => {
  if (process.env.APP_VARIANT !== 'dev') return config;
  const id = `${config.android.package}.dev`;
  return {
    ...config,
    name: `${config.name} (Dev)`,
    android: { ...config.android, package: id },
    ios: { ...config.ios, bundleIdentifier: id },
  };
};
