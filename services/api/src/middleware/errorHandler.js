/**
 * Global Express error handler.
 * Logs the error and returns a clean JSON response.
 */
export function errorHandler(err, req, res, next) {
    const status = err.status || 500
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.path} → ${status}:`, err.message)
    if (process.env.NODE_ENV === 'development') {
        console.error(err.stack)
    }
    res.status(status).json({
        error: status >= 500 ? 'Internal server error' : err.message,
        ...(process.env.NODE_ENV === 'development' && { debug: err.stack }),
    })
}
