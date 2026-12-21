// The update origin is fixed in the native build. Never take it from user input.
module.exports = ({ config }) => {
  const provider = process.env.OTA_PROVIDER || 'eas';
  if (!['eas', 'self-hosted'].includes(provider)) {
    throw new Error('OTA_PROVIDER harus eas atau self-hosted.');
  }
  const selfHosted = provider === 'self-hosted';
  let url = 'https://u.expo.dev/' + config.extra.eas.projectId;
  if (selfHosted) {
    const value = process.env.OTA_SELF_HOSTED_URL;
    if (!value) throw new Error('Isi OTA_SELF_HOSTED_URL dengan endpoint manifest Expo Updates.');
    const endpoint = new URL(value);
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
        endpoint.search || endpoint.hash || endpoint.pathname.startsWith('/api/v1/index.php')) {
      throw new Error('Gunakan URL HTTPS khusus manifest OTA tanpa kredensial atau parameter.');
    }
    url = endpoint.href;
  }
  return {
    ...config,
    runtimeVersion: { policy: 'fingerprint' },
    updates: {
      enabled: true,
      url,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
      ...(selfHosted && { requestHeaders: { 'expo-channel-name': process.env.OTA_CHANNEL || 'production' } }),
    },
  };
};
