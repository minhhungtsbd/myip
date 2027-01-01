# Kế hoạch nâng cấp giao diện Cloudmini MyIP

Tài liệu này là bản giao việc cho người dựng giao diện (Gemini). Phần 1 đến 6 là việc phải làm trong đợt này. Phần 7 là lộ trình sau, không làm bây giờ.

## 1. Hiện trạng

Trang tĩnh HTML, CSS và JavaScript thuần trên Cloudflare Pages. API nằm ở `functions/` và `lib/`, chạy tốt và không cần đổi.

| Trang | Tệp | Script |
| --- | --- | --- |
| IP của tôi | `site/index.html` | `site/app.js`, `site/dns-leak/dns.js` |
| Tra cứu IP | `site/ip-lookup/index.html` | `site/app.js` |
| DNS Leak Test | `site/dns-leak/index.html` | `site/dns-leak/dns.js` |
| 404 | `site/404.html` | không có |

Vấn đề cần giải quyết:

1. Khối IP dành nhiều chỗ cho hình radar trang trí, trong khi ISP và ASN nằm dưới màn hình đầu.
2. Chi tiết kết nối là 10 ô viền giống hệt nhau, khó đọc lướt. Trên điện thoại trang dài gần 2.000 px.
3. Trong lúc tải, bảng tín hiệu ghi "Chưa có dữ liệu". Người dùng dễ hiểu nhầm là đã có kết quả.
4. Khi các nguồn bất đồng, trang chỉ ghi "Nguồn trả kết quả khác nhau", không cho biết bao nhiêu nguồn phát hiện.
5. Trang tra cứu không tóm tắt mức đồng thuận giữa các nguồn, dù đây là giá trị chính của trang. Bảng nguồn thiếu cột ASN dù API có trả.
6. Nhập sai IP chỉ báo lỗi sau khi tải lại trang. Khi quá thời gian chờ, lỗi hiện bằng tiếng Anh của trình duyệt.
7. Nút "Sao chép" giữ chữ "Đã sao chép" mãi mãi.
8. Mũi tên ↗ trên menu gợi ý liên kết ra ngoài, trong khi đó là trang nội bộ. Nút và liên kết trên điện thoại chỉ cao khoảng 30 px.
9. Trang DNS và 404 thiếu chân trang, thẻ meta và kiểu dáng đồng bộ.
10. Chỉ có giao diện tối.

## 2. Định hướng thiết kế

Một công cụ đo mạng chính xác, yên tĩnh, đáng tin. Người dùng mở trang để lấy một con số, nên địa chỉ IP là phần tử lớn nhất trang và phải đọc được ngay.

Giữ nhận diện MyIP hiện có: biểu tượng quả cầu, xanh lá đậm và xanh bạc hà. Cập nhật sau đợt dựng đầu: logo được vẽ lại với nét đậm, ít chi tiết để rõ ở 16 px, và `myip-share.png` được tạo lại theo logo đó.

**Bố cục chung.** Đầu trang và khối IP cùng nằm trên một dải xanh đậm tràn hết chiều ngang. Phần dưới là nền sáng, chia nhóm bằng khoảng trắng, tiêu đề và đường kẻ mảnh. Chỉ dùng khung viền khi nội dung thật sự là một công cụ riêng hoặc một bảng.

**Sáng và tối.** Mặc định sáng, tự chuyển tối theo `prefers-color-scheme`. Không làm nút chuyển. Dải đầu trang giữ màu xanh đậm ở cả hai chế độ.

Màu khởi điểm, khai báo bằng biến CSS. Có thể tinh chỉnh nhưng phải giữ tông và độ tương phản:

| Vai trò | Sáng | Tối |
| --- | --- | --- |
| Nền trang | `#f6f9f7` | `#0e1716` |
| Bề mặt | `#ffffff` | `#152120` |
| Chữ chính | `#12231f` | `#e8f2ee` |
| Chữ phụ | `#4d635c` | `#9fb5ae` |
| Đường kẻ | `#d8e3de` | `#2a3b38` |
| Nhấn, liên kết, nút | `#0b6b4c` | `#83edbd` |
| Cảnh báo | `#9a4a00` | `#ffc48a` |
| Dải đầu trang | `#102e24` | `#0f2a22` |
| Nhấn trên dải | `#83edbd` | `#83edbd` |

**Chữ.** Dùng phông hệ thống, không tải phông ngoài: `"Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`. Phông đơn cách chỉ dùng cho IP, ASN và tọa độ. Cỡ chữ nội dung tối thiểu 14 px, ô nhập 16 px để iOS không tự phóng to. Dấu tiếng Việt không được bị cắt, nên tiêu đề cần `line-height` từ 1.2.

**Không dùng:** hình radar, lưới trang trí, quầng sáng, chữ gradient, nhãn nhỏ viết hoa giãn chữ phía trên tiêu đề, thẻ lồng thẻ, hàng loạt ô viền giống nhau, emoji, ký tự mũi tên (→ ↗) trong chữ.

**Chuyển động.** Chỉ dùng cho phản hồi trạng thái (di chuột, đang tải), dưới 200 ms, và tắt khi có `prefers-reduced-motion`.

## 3. Từng trang

### 3.1. IP của tôi (`/`)

1. **Dải đầu trang**
   - Logo và menu hai mục: "IP của tôi", "Tra cứu IP". Không thêm mục DNS, mục này đã được chủ trang bỏ có chủ đích.
   - `h1` "Địa chỉ IP của bạn", cỡ vừa. Bên dưới là IP rất lớn, nhãn IPv4 hoặc IPv6, nút sao chép.
   - Một dòng: cờ, vị trí. Một dòng: ISP và ASN.
   - Liên kết "So sánh vị trí giữa các nguồn".
   - Ô "Tra cứu IP khác" nằm trong dải, rõ ràng nhưng nhẹ hơn IP.
2. **Phân loại kết nối.** Bốn tín hiệu Proxy, VPN, Tor, Trung tâm dữ liệu nằm trên một hàng ở màn hình rộng, 2 x 2 hoặc danh sách ở điện thoại. Mỗi tín hiệu có biểu tượng SVG và chữ, không phân biệt chỉ bằng màu. Bên dưới là điểm AbuseIPDB và Scamalytics kèm thanh mức, rồi dòng ghi nguồn.
3. **Chi tiết kết nối.** Hai cột danh sách nhãn và giá trị: "Mạng" (quốc gia, khu vực, ISP, ASN, múi giờ theo IP, điểm kết nối Cloudflare) và "Trình duyệt" (trình duyệt, hệ điều hành, ngôn ngữ, múi giờ).
4. **Kiểm tra rò rỉ.** WebRTC trước, DNS ngay bên dưới. Mỗi công cụ có tên, một câu mô tả, nút chạy và chỗ hiện kết quả. Vẫn ghi rõ dùng STUN của Google và dnsleak.dev.

### 3.2. Tra cứu IP (`/ip-lookup/`)

1. Dải đầu trang có `h1`, ô tìm kiếm lớn và nút "Dùng IP của tôi".
2. Khi chưa tra cứu: một đoạn ngắn nói trang so sánh được những gì, kèm hai IP mẫu bấm được (`1.1.1.1`, `2606:4700:4700::1111`). Ẩn đoạn này khi có truy vấn.
3. Khi có kết quả, theo thứ tự:
   - IP, cờ, vị trí, ISP và **câu đồng thuận**, ví dụ "6/7 nguồn cùng xác định Úc". Tính từ mã quốc gia của các nguồn định vị có kết quả. Nếu các nguồn bất đồng thì nói rõ. Nếu chỉ một nguồn có kết quả thì không dùng từ "cùng".
   - Chi tiết và phân loại kết nối cạnh nhau ở màn hình rộng.
   - Bảng đối chiếu: Nguồn, Vị trí, ISP / Tổ chức, ASN. Đánh dấu bằng chữ các dòng có quốc gia khác đa số.
   - Bản đồ, chỉ tải khi người dùng bấm.

### 3.3. DNS Leak Test (`/dns-leak/`)

Dùng cùng dải đầu trang, chân trang và kiểu công cụ như trang chủ. Bổ sung thẻ meta còn thiếu theo mẫu hai trang kia (theme-color, robots, Open Graph, Twitter).

### 3.4. 404

Cùng đầu trang và chân trang, `noindex`, favicon, một câu giải thích, hai lối đi: "Xem IP của tôi" và "Tra cứu IP".

## 4. Hành vi cần sửa trong JavaScript

- Trạng thái đang tải ghi "Đang kiểm tra…" cho từng tín hiệu. "Chưa có dữ liệu" chỉ dùng khi đã tải xong mà không có dữ liệu. Chừa sẵn chỗ để trang không nhảy.
- Khi nguồn bất đồng: "2/4 nguồn phát hiện" với trạng thái cảnh báo. `data-state` nhận `true`, `false`, `mixed`, `loading` hoặc `unknown`.
- Nút sao chép trở lại chữ "Sao chép" sau khoảng 2 giây. Báo kết quả cho trình đọc màn hình.
- Kiểm tra định dạng IPv4 và IPv6 trước khi gửi biểu mẫu, ở cả hai trang. Cắt khoảng trắng đầu cuối. Lỗi hiện bằng chữ cạnh ô nhập, gắn `aria-invalid` và `aria-describedby`. Máy chủ vẫn là nơi quyết định cuối cùng, nên không được chặn nhầm IPv6 hợp lệ như `::1` hoặc `::ffff:1.2.3.4`.
- Lỗi mạng, quá thời gian và phản hồi không phải JSON đều hiện câu tiếng Việt dễ hiểu. Giữ nguyên câu lỗi do API trả về.
- Khi `/api/me` lỗi: có nút "Thử lại", phần trình duyệt vẫn hiện bình thường.
- `dns.js` chạy ở cả trang chủ và `/dns-leak/`, không được gây lỗi khi thiếu phần tử.

## 5. Ràng buộc kỹ thuật

- Chỉ sửa: `site/index.html`, `site/ip-lookup/index.html`, `site/dns-leak/index.html`, `site/404.html`, `site/style.css`, `site/app.js`, `site/dns-leak/dns.js`.
- Không sửa `functions/`, `lib/`, `worker/`, `site/_headers`, `site/_routes.json`, `site/flags/`, `package.json`, cấu hình wrangler. Không thêm thư viện, bước build, phông hoặc tài nguyên từ miền khác.
- CSP hiện tại là `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'`. Vì vậy **không được dùng**: thẻ `<style>`, thuộc tính `style="..."`, script nội tuyến, `onclick="..."`, và `data:` URI ở bất kỳ đâu, kể cả trong CSS. Biểu tượng phải là thẻ `<svg>` nằm trong HTML hoặc tạo bằng `createElementNS`.
- Dữ liệu từ API chỉ đưa vào trang bằng `textContent` hoặc `append`. Không dùng `innerHTML`.
- Giữ nguyên URL, tham số `?query=`, canonical, tiêu đề trang, mô tả, Open Graph và liên kết ghi công IP2Location.io, IPinfo, dnsleak.dev.
- Giữ các liên kết Cloudmini, VPS, Proxy ở chân trang.
- Không khôi phục trang `/proxy-check`, trang này đã bị gỡ có chủ đích.
- Giữ các `id` mà JavaScript đang dùng. Có thể thêm `id` mới.
- Biểu mẫu tra cứu vẫn là `GET` tới `/ip-lookup/` để hoạt động cả khi JavaScript lỗi.
- Mã phải dễ đọc, không nén, theo phong cách hiện có: thụt lề 2 dấu cách, nháy đơn trong JavaScript.

Hình dạng API: `/api/me` trả `ip, version, country (mã 2 chữ), city, region, timezone, asn, organization, postal, latitude, longitude, colo`. `/api/lookup?ip=` trả `{ ip, version, sources: [...] }`. Mỗi nguồn có `name, website, kind ('geolocation' | 'reputation'), status ('ok' | 'unavailable'), reason` và các trường tùy chọn `country, countryCode, region, city, latitude, longitude, timezone, postal, organization, asn, network, vpn, proxy, tor, hosting, abuseScore, reports, fraudScore`. Mọi trường tùy chọn đều có thể thiếu, kể cả `countryCode`.

## 6. Tiêu chí nghiệm thu

1. Không cuộn ngang toàn trang ở 320, 375, 768 và 1280 px, kể cả với IPv6 đủ 39 ký tự.
2. Ở 1280 x 800, màn hình đầu của trang chủ có IP, vị trí, ISP, ASN và ô tra cứu.
3. Ở 375 px, nút và mục menu cao ít nhất 44 px. Bảng vẫn đọc được.
4. Chữ đạt tương phản WCAG AA ở cả sáng và tối.
5. Dùng được hoàn toàn bằng bàn phím, có viền focus rõ, mỗi trang đúng một `h1`.
6. Không có lỗi console và không vi phạm CSP.
7. Hoạt động đúng khi: `/api/me` lỗi, `/api/lookup` trả 400, 429 hoặc 503, mọi nguồn đều không có kết quả.

## Bổ sung: nâng cấp trang chủ

Phần này thay cho bố cục trang chủ ở mục 3.1.

- Dải đầu trang chia hai cột: IP, vị trí và ô tra cứu bên trái, khung "Đánh giá IP" bên phải. Dưới 900 px thì xếp dọc.
- Khung đánh giá đưa ra một kết luận kèm lý do, không tự tính điểm phần trăm. Chỉ hiện điểm do AbuseIPDB và Scamalytics trả về.
  - Rủi ro cao: đa số nguồn phát hiện Tor, hoặc có điểm trên 75.
  - Cần chú ý: có nguồn phát hiện Proxy, VPN hoặc Tor, có điểm trên 25, hoặc từ một nửa số nguồn trở xuống cho là trung tâm dữ liệu.
  - IP máy chủ: đa số nguồn xác định là trung tâm dữ liệu và không có dấu hiệu nào ở trên. Dùng màu trung tính vì đây là trường hợp bình thường của khách dùng VPS.
  - Sạch: không có dấu hiệu nào ở trên, với ít nhất hai loại tín hiệu và hai nguồn có dữ liệu.
  - Chưa đủ dữ liệu: các trường hợp còn lại.
- Quy tắc nằm ở hàm `assessIp` trong `site/app.js` và được giải thích cho người dùng ở mục "Cách đánh giá". Khi đổi ngưỡng phải sửa cả hai nơi.
- Chi tiết kết nối là hai cột có biểu tượng. WebRTC và DNS là hai dòng trong cột "Trình duyệt" và chỉ chạy khi người dùng bấm, vì có gửi dữ liệu tới Google và dnsleak.dev.

## 7. Lộ trình sau (không làm trong đợt này)

1. **Đo lường.** CSP đang chặn script Cloudflare Web Analytics, nên số liệu truy cập không được ghi. Chủ trang cần chọn cho phép script trong CSP hoặc tắt tính năng này.
2. **Kiểm thử tự động.** Dự án chưa có bài kiểm thử. Ưu tiên phần đọc dữ liệu trong `lib/providers.js` và chuẩn hóa IPv6.
3. **SEO.** Nội dung giải thích ngắn về IP, WebRTC và DNS, kèm dữ liệu có cấu trúc.
4. **Tiếng Anh.** Bản dịch ở `/en/` với `hreflang`.
5. **Tính năng.** Hiện đồng thời IPv4 và IPv6, xuất kết quả JSON.
