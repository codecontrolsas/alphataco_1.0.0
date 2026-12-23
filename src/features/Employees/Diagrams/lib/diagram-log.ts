/**
 * Estado con el que se registra un día borrado en `diagrams_logs`. El trigger de `employees_diagram` solo anota altas
 * y cambios (a propósito: un borrado en cascada del empleado no debe escribir historial), así que el borrado lo anota
 * la acción de limpieza.
 */
export const DELETED_LOG_STATE = 'Borrado';
