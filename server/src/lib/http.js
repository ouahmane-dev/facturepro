export class HttpError extends Error {
  constructor(status, message, code = 'error') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const badRequest = (m) => new HttpError(400, m, 'bad_request');
export const unauthorized = (m = 'Authentification requise.') => new HttpError(401, m, 'unauthorized');
export const forbidden = (m = 'Action non autorisée pour votre profil.') => new HttpError(403, m, 'forbidden');
export const notFound = (m = 'Ressource introuvable.') => new HttpError(404, m, 'not_found');
export const conflict = (m) => new HttpError(409, m, 'conflict');

export const ok = (patch = {}, extra = {}) => ({ ok: true, patch, ...extra });