// File: Dockerfile
// Generated: 2025-10-16 14:37:15 UTC
// Project ID: proj_db84aa9d3bff
// Task ID: task_di2a61qhj4qt

module.exports = `COPY package*.json ./

# Install production dependencies only
# Using npm ci for deterministic builds
RUN npm ci --only=production && \\
    npm cache clean --force

# Copy application source code
COPY . .

# Generate Prisma client
RUN npx prisma generate

# ============================================
# Stage 2: Production - Final runtime image
# ============================================
FROM node:18-alpine

# Set environment variables
ENV NODE_ENV=production \\
    PORT=3000 \\
    TZ=UTC

# Install runtime system dependencies
# - postgresql-client: For database connectivity
# - tzdata: For timezone handling
# - curl: For health checks
# - dumb-init: For proper signal handling
RUN apk add --no-cache \\
    postgresql-client \\
    tzdata \\
    curl \\
    dumb-init

# Create non-root user and group
# Using standard nodejs user (uid 1001) for security
RUN addgroup -g 1001 -S nodejs && \\
    adduser -S nodejs -u 1001

# Set working directory
WORKDIR /app

# Copy node_modules from builder stage
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules

# Copy application code from builder
COPY --from=builder --chown=nodejs:nodejs /app/package*.json ./
COPY --from=builder --chown=nodejs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nodejs:nodejs /app/src ./src

# Ensure proper ownership of all files
RUN chown -R nodejs:nodejs /app

# Expose application port
# Port 3000 handles both HTTP and WebSocket connections
EXPOSE 3000

# Configure health check
# Checks /health endpoint every 30 seconds
# Timeout after 10 seconds, retry 3 times before marking unhealthy
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=40s \\
    CMD curl -f http://localhost:3000/health || exit 1

# Switch to non-root user for security
USER nodejs

# Use dumb-init to handle signals properly
# Ensures graceful shutdown on SIGTERM/SIGINT
ENTRYPOINT ["dumb-init", "--"]

# Start application
CMD ["node", "src/server.js"]`;
