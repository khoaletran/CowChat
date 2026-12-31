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

## Truy cập từ điện thoại qua Cloudflare Workers

Dùng Node 24, pnpm và Windows có Task Scheduler cùng Windows Script Host. PC cần đăng nhập, có mạng và không ngủ. Worker phục vụ giao diện khi PC tắt, nhưng dữ liệu và AI cần bridge online. Thời gian đánh thức Durable Object, bộ nhớ và hạn mức miễn phí phụ thuộc tải thực tế. Không có cam kết độ trễ bằng 0 hoặc RAM cố định.

### Chuẩn bị

Chạy tại thư mục gốc trong PowerShell 7. Đặt PIN mạnh trong CowChat trước khi triển khai. Mọi người có PIN đều có thể gọi AI và giao việc trên PC. Tránh chia sẻ URL chứa PIN. Nếu bỏ APP_PIN trên Worker, kết nối realtime từ Internet sẽ không được bảo vệ.

```powershell
pnpm install
pnpm build
pnpm --filter bridge test:relay
Copy-Item bridge/.env.example bridge/.env -NoClobber
```

Trong `bridge/.env`, điền RELAY_URL dạng `wss://warroom-chat.<subdomain>.workers.dev` với subdomain thực của tài khoản, không thêm /bridge. Tạo BRIDGE_SECRET riêng bằng trình quản lý mật khẩu (ít nhất 32 byte ngẫu nhiên). APP_PIN phải giống PIN local và secret APP_PIN trên Worker. Không dùng lại BRIDGE_SECRET làm PIN. Không commit file này. Nếu đổi PIN, cập nhật cả ba nơi rồi khởi động lại bridge. Khi dùng server đã chạy sẵn, bảo đảm server chỉ nghe trên loopback nếu không cần LAN.

### Triển khai

1. Đăng nhập tài khoản Cloudflare có workers.dev.

```powershell
pnpm --filter cloudflare exec wrangler login
```

2. Nhập lần lượt hai giá trị tương ứng với bridge/.env tại lời nhắc của Wrangler. Nếu Wrangler hỏi tạo Worker warroom-chat lần đầu, kiểm tra tên và tài khoản trước khi tiếp tục.

```powershell
pnpm --filter cloudflare exec wrangler secret put BRIDGE_SECRET
pnpm --filter cloudflare exec wrangler secret put APP_PIN
```

3. Build và phát hành, đối chiếu URL Wrangler in ra với RELAY_URL rồi cài tác vụ cho người dùng hiện tại.

```powershell
pnpm build && pnpm --filter cloudflare deploy
.\scripts\install-startup.ps1
```

Mở URL HTTPS Wrangler trả về trên điện thoại, nhập PIN rồi thêm vào màn hình chính. Kiểm tra `data/bridge.log` có Connected và `/api/rooms` hoạt động sau khi đăng nhập. Running chỉ xác nhận tiến trình đã bật. Log giữ một bản cũ khoảng 1 MiB. Nếu không có quyền tạo task hoặc Windows tắt VBScript, chạy thử thủ công bằng `pnpm --filter bridge start`.

### Gỡ tự chạy

```powershell
.\scripts\uninstall-startup.ps1
```

Script dừng bridge và server con của nó, giữ server có sẵn, dữ liệu và Worker. Muốn ngừng cung cấp giao diện công khai, tắt Worker trong tài khoản Cloudflare.
