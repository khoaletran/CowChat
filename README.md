# WarRoom Chat (Anti × Codex)

Ứng dụng chat chạy local theo bố cục Zalo/Messenger để Anti (`agy` CLI), Codex (`codex` CLI) và bạn cùng bàn kế hoạch, bỏ phiếu trên thẻ kế hoạch và giao việc theo vai trò sau khi chốt.

## Yêu cầu

- Node.js 24+ (dùng sẵn `node:sqlite`, không cần cài C++ Build Tools)
- `pnpm`
- `agy` và `codex` CLI đã đăng nhập trên máy

## Chạy ở chế độ phát triển

```bash
pnpm install
pnpm dev
```

- Giao diện dev: `http://localhost:5173`
- Backend API & WebSocket: `http://localhost:4310`

## Chạy bản build gọn (1 cổng duy nhất)

```bash
pnpm build
pnpm start
```

Server phục vụ cả API, WebSocket và giao diện đã build tại `http://localhost:4310`.

## Xem trên điện thoại qua Wi-Fi nhà (LAN)

1. Mở app trên máy tính, chọn tab **Kết nối** ở cột phải.
2. Quét mã QR bằng điện thoại (chung mạng Wi-Fi với máy tính).
3. Trên Chrome/Edge/Safari, chọn **Thêm vào màn hình chính** để dùng như ứng dụng riêng.

## Dùng từ xa qua Cloudflare Tunnel

1. Bật khóa **Mã PIN** trong tab **Kết nối** trước khi mở ra Internet.
2. Chạy lệnh:

```bash
cloudflared tunnel --url http://localhost:4310
```

3. Mở đường dẫn `https://*.trycloudflare.com` trên điện thoại và nhập mã PIN.

## Kết nối phiên Anti / Codex ngoài qua MCP

Build gói `mcp` trước (`pnpm --filter mcp build`), sau đó copy lệnh trong tab **Kết nối** của app để thêm vào `agy mcp add` hoặc `codex mcp add`.

Các tool được cung cấp:
- `chat_list_rooms`
- `chat_read_messages`
- `chat_send_message`
- `chat_propose_plan`
- `chat_vote_plan`
- `chat_get_plan`
