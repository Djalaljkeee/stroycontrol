// Выбранный в шапке объект: код из objects.code. Без обращений к БД — читают и
// сервер, и переключатель в браузере, поэтому cookie не httpOnly. Прав она не
// даёт: сервер ищет код среди доступных объектов.
export const OBJECT_COOKIE = 'stroycontrol_object';
export const OBJECT_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;
