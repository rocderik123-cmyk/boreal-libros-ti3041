FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
ARG VITE_API_URL=https://boreal-api-z5e2.onrender.com/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 10000
CMD ["/bin/sh", "-c", "printf 'server { listen 0.0.0.0:%s; location / { root /usr/share/nginx/html; index index.html; try_files $uri $uri/ /index.html; } }\n' \"${PORT:-10000}\" > /etc/nginx/conf.d/default.conf && exec nginx -g 'daemon off;'"]