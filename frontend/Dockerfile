FROM node:20-alpine

WORKDIR /app

# Chỉ sao chép package.json để tránh lỗi npm/cli#4828 bỏ qua optional native binding trên Alpine musl
COPY package.json ./
RUN npm install --include=optional

COPY . .

ARG VITE_API_URL=http://localhost:3000
ARG VITE_API_PREFIX=/api/v1
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_API_PREFIX=$VITE_API_PREFIX

RUN npm run build

EXPOSE 5173

CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0", "--port", "5173"]
