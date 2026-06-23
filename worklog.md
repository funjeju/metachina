---
Task ID: 1
Agent: Main Orchestrator
Task: PromptForge MVP Phase 0+1 전체 구현

Work Log:
- 8개의 MD 문서 분석 (core, architecture, engine, backend, frontend, roadmap, design-system, CLAUDE.md)
- Design System 구축: globals.css에 PromptForge 전용 CSS 변수 (라이트/다크) 정의, Pretendard 폰트 CDN 로드
- Prisma Schema 작성: Session, UsageLog, User 모델 (Firestore→SQLite 적응), db push 완료
- Layout 업데이트: next-themes ThemeProvider, 한국어 메타데이터, Pretendard 폰트
- LLM 래퍼 작성 (src/lib/llm/index.ts): z-ai-web-dev-sdk 서버 전용 캡슐화, 재시도 로직
- 엔진 프롬프트 템플릿: 1층 의도측정 (src/lib/engine/prompts/intent.ts), 3층 전문가 체인 (src/lib/engine/prompts/generate.ts)
- API 라우트: POST /api/intent (1층), POST /api/generate (3층) — JSON 파싱, 에러 핸들링, DB 로깅 포함
- Zustand 스토어 (src/lib/store.ts): 5단계 플로우 상태 관리 (idle→loading_intent→answering→loading_generate→result)
- 메인 페이지 (src/app/page.tsx): 전체 5단계 플로우 UI, framer-motion 애니메이션, 테마 토글, 복사 버튼
- VLM으로 스크린샷 디자인 검증 완료
- ESLint 통과

Stage Summary:
- DECISION: 첫 모듈 = image_prompt (이미지 생성 프롬프트)
- DECISION: DB = Prisma/SQLite (Firestore 대체)
- DECISION: 제품명 = PromptForge (가칭)
- 프로덕션 레디 코드: API 에러 핸들링, 토스트 알림, 복사 피드백, 반응형 레이아웃
- 다크모드 시스템 전체 구현 (CSS 변수 기반)