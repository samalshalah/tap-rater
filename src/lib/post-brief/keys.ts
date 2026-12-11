/** Key used to hide one item from posts, e.g. "service:teeth whitening". Shared by the server and the client screen. */
export const briefKey = (kind: 'service' | 'product' | 'city' | 'faq', name: string) => `${kind}:${name.trim().toLowerCase()}`.slice(0, 220);
