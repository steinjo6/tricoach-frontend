// Mock für das SvelteKit-Modul in Komponententests (Server-Rendering)
export const enhance = () => ({ destroy() {} });
export const applyAction = async () => {};
export const deserialize = (value) => JSON.parse(value);
