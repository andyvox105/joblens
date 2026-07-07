# Kế hoạch phát triển: Hệ thống Job Matching cá nhân
 
> Công cụ cá nhân giúp cào job theo config, phân tích CV bằng AI, và ghép để đưa ra danh sách job phù hợp đã được enrich. Thiết kế theo hướng right-sized: gọn nhất có thể để chạy được, nhưng để sẵn đường nâng cấp khi cần làm dày portfolio.
 
## 1. Mục tiêu
 
- **MVP:** Từ một config cào job và một CV upload lên, hệ thống trả về danh sách job tiềm năng đã được enrich (fit score, kỹ năng khớp, kỹ năng thiếu, lý do phù hợp).
- **Giai đoạn sau:** Tự động sinh CV được tailor theo từng job dựa trên dữ liệu đã có.
- **Ràng buộc:** Chi phí gần như $0, chạy được ở quy mô cá nhân (dưới 10 người dùng).
## 2. Kiến trúc tổng thể (right-sized)
 
Gom về **2 service host** (Vercel + Neon) cộng LLM API. Scraper là một script Crawlee đứng riêng, chạy on-demand hoặc theo lịch, ghi thẳng vào database.
 
```
    [ Scraper ]                         [ CV parse ]
  Crawlee, on-demand/cron              LLM extract → profile
        │                                     │
        └──────────────┐       ┌──────────────┘
                       ▼       ▼
              [ Neon Postgres + pgvector ]
               Jobs, profiles, embeddings
                       │
                       ▼
                 [ Matching ]
          pgvector top-N + LLM re-rank
                       │
                       ▼
                 [ Dashboard ]
             Fit score, gap, enrich
```
 
Nguyên tắc thiết kế: một database (Neon) lo cả dữ liệu quan hệ lẫn vector search qua `pgvector`, thay vì tách thành nhiều service. Toàn bộ logic matching nằm gọn trong một API route.
 
## 3. Tech stack
 
| Thành phần | Công nghệ | Chi phí |
|---|---|---|
| UI + API | Next.js trên Vercel | Free tier |
| Database (quan hệ + vector) | Neon Postgres + `pgvector` | Free tier |
| Scraper | Crawlee (Cheerio / Playwright) | Open-source, chạy local hoặc GitHub Actions |
| Scheduled run | GitHub Actions cron | Free tier |
| LLM (parse, enrich, re-rank) | Gemini Flash (dev) / Claude Haiku (data thật) | Free / vài cent/ngày |
| Embedding | Gemini embedding hoặc model local | Free |
 
## 4. Roadmap theo phase
 
### Phase 0 — Nền tảng
Định nghĩa 3 schema (xem mục 5) trước khi code, vì đây là "hợp đồng" giữa các module. Setup repo, Neon database, bật extension `pgvector`, dựng khung Next.js.
 
### Phase 1 — Pipeline cào job (Data A)
- Viết script Crawlee nhận config, cào một nguồn job VN (ITviec / TopCV) trước để spike.
- Dùng `CheerioCrawler` (HTTP thuần) cho site server-render, rate-limit 2–5s/request.
- Normalize kết quả về schema chuẩn, dedupe theo URL, sinh embedding, ghi vào Neon.
- **Acceptance:** cào được ≥ 1 nguồn, ra danh sách job chuẩn hóa có embedding trong DB.
### Phase 2 — Upload CV + phân tích (Data B)
- Tab upload nhận PDF/DOCX, extract text (`pdf-parse`, `mammoth`).
- Gửi qua LLM với prompt yêu cầu trả JSON đúng schema Data B; validate bằng Zod, retry nếu parse lỗi.
- Hiển thị lại profile đã trích xuất cho người dùng chỉnh sửa trước khi match.
### Phase 3 — Matching engine + enrichment
- Tầng lọc: `SELECT ... ORDER BY embedding <=> :profile_embedding LIMIT 30` lấy top job gần nhất.
- Tầng re-rank + enrich: đẩy 30 job đó kèm profile qua LLM, trả về fit score (0–100), matched skills, missing skills (gap), lý do phù hợp, gợi ý điểm nên nhấn khi apply.
- **Acceptance:** với 1 CV + 1 config, trả về ≥ 10 job có đầy đủ trường enrich trong < 5 phút.
### Phase 4 — Dashboard MVP
Ba màn hình: form config + trigger cào, tab upload CV + xem profile, dashboard kết quả (card job với fit score, expand xem gap/lý do, link apply). Sort theo fit score.
 
## 5. Data schemas
 
### Config cào job
`keywords`, `location`, `level`, `job_type`, `source`, `max_results`.
 
### Data A — Job đã chuẩn hóa
`title`, `company`, `description`, `required_skills[]`, `salary`, `url`, `posted_date`, `embedding (vector)`.
 
### Data B — Profile ứng viên
`skills[] (kèm số năm)`, `experience[]`, `education`, `languages`, `desired_salary`, `embedding (vector)`.
 
### Match result
`job_id`, `fit_score`, `matched_skills[]`, `missing_skills[]`, `reason`, `apply_tips`.
 
## 6. LLM và bảo mật dữ liệu
 
Gemini free tier cho phép Google dùng input/output để train model. CV thật chứa thông tin cá nhân, nên:
 
- Dùng **Gemini Flash free** để dev/test với **CV mẫu**.
- Khi xử lý **CV thật**, chuyển sang **Claude Haiku** (không train trên data API) hoặc Gemini paid tier.
- Chi phí paid ở quy mô này vẫn chỉ vài cent/ngày.
## 7. Chi phí
 
Toàn bộ stack chạy ở **$0** cho giai đoạn dev và quy mô cá nhân: Vercel, Neon, GitHub Actions đều free tier; LLM free khi dev. Chi phí chỉ phát sinh ở mức vài cent/ngày khi xử lý dữ liệu thật cần bảo mật.
 
## 8. Đường nâng cấp (khi muốn làm dày portfolio)
 
Kiến trúc cố tình để sẵn "đường nâng cấp" — mỗi bước độc lập, không phải viết lại:
 
- **Thêm queue:** thay script scraper bằng worker BullMQ + Upstash Redis → chứng minh event-driven architecture, retry/backoff, dead-letter.
- **Thêm vector DB chuyên dụng:** migrate cột vector từ `pgvector` sang Qdrant Cloud (free 1GB) → chứng minh ANN search ở quy mô lớn.
- **Thêm proxy rotation:** bật Webshare (10 proxy free) trong `ProxyConfiguration` của Crawlee cho các site anti-bot mạnh như LinkedIn.
## 9. Giai đoạn sau MVP: Tạo CV
 
Vì Data B đã có cấu trúc và mỗi job enriched đã có matched/missing skills, việc tailor CV theo job gần như là ghép hai JSON qua một prompt LLM: sinh CV nhấn mạnh matched skills, viết lại bullet kinh nghiệm theo ngôn ngữ của JD, xuất PDF. Đây là lý do nên đầu tư kỹ schema ngay từ Phase 0 — nó mở đường cho feature này gần như miễn phí.
 