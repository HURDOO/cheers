# 릴스 제작·검토 흐름

> 릴스를 만들거나 수정 요청을 처리하는 에이전트는 [릴스 제작 에이전트 지침](REELS_AGENT_GUIDE.md)을 먼저 읽는다.

## 역할

- **Claude**: 영상 선정, 컨셉, 화면 문구, 타이밍을 정해 렌더 스펙을 쓰고 렌더한 뒤 Admin에 후보로 올린다. 수정 요청을 반영한다.
- **사용자**: Admin `릴스 검토`에서 영상을 보고 화면 문구를 직접 고치거나, 그 밖의 변경을 수정 요청으로 남긴 뒤 채팅으로 알린다. 충분하면 승인한다.

권리 확인 기록은 저장하지 않는다. 사용 허락은 사용자가 직접 책임지고, 스펙에는 화면에 노출할 출처 문구만 둔다.

## 상태

`후보(candidate) → 수정 요청(changes_requested) → 수정 완료(revised) → 승인(approved) → 업로드 완료(published)`

- 수정 요청을 남기면 `수정 요청`이 된다.
- Claude가 요청을 모두 해결하거나 스펙을 다시 등록하면 `수정 완료`가 된다.
- 승인과 업로드 완료는 사용자가 Admin에서 직접 바꾼다.

## Admin에서 할 수 있는 것

- 영상 재생, 타임코드를 눌러 해당 장면으로 이동
- 화면 문구(출처, 제목, 부제, 가사, 라벨, 상단 상태 문구) 직접 수정 → `저장하고 다시 렌더`
- 문구별 수정 요청, 영상 전체 수정 요청(현재 재생 시점 첨부 가능), 요청 취소
- 제목, 검토 상태, 게시물 본문 편집
- MP4 내려받기, 후보 삭제

영상 구간, 타이밍, 줌, 색보정은 Admin에서 바꾸지 않는다. 수정 요청으로 남긴다. 영상 카드의 `다시 렌더 필요`는 저장된 스펙이 마지막 렌더와 다를 때만 표시된다(수정 요청만 남긴 경우는 해당 없음).

## Claude 쪽 명령

```bash
npm run reels:review -- add <candidate.json> [--replace] [--render]
npm run reels:review -- export <reel-id> [out.json]   # 스펙을 꺼내 고친 뒤 add --replace
npm run reels:review -- show <reel-id>                # 화면 문구와 경로·타임코드
npm run reels:review -- requests [reel-id]            # 열린 수정 요청
npm run reels:review -- resolve <reel-id> <request-id> [답변]
npm run reels:render -- <reel-id>
```

## 후보 파일 형식

`content/production/reels/<id>.json`

```json
{
  "id": "2026-aria-4-years",
  "title": "…",
  "concept": "한 줄 컨셉",
  "caption": "게시물 본문",
  "status": "candidate",
  "spec": {
    "color": "red",
    "credit": "영상 디카츄의 사진창고",
    "segments": [
      { "source": "https://www.youtube.com/watch?v=…", "start": 1063.7, "end": 1068.85, "grade": "red",
        "lift": "eq=gamma=1.28:brightness=0.02", "punches": [{ "t": 2.15, "shake": true }] }
    ],
    "stacks": [{ "t0": 0, "t1": 3, "y": 830, "items": [{ "style": "kicker", "text": "…" }, { "style": "big", "text": "두 줄\n제목" }] }],
    "statusLines": [{ "t0": 3.1, "t1": 13.3, "text": "반주 OFF · 관중 목소리만", "pulse": true }],
    "lyrics": [{ "t0": 3.15, "t1": 5.1, "text": "자! 지축을 박차고", "label": "2022 · 합동응원" }],
    "bands": [{ "t0": 3, "t1": 13.4 }],
    "flashes": [{ "t": 13.35, "a": 0.35 }],
    "dims": [{ "t": 3.1, "a": 0.35, "d": 0.5 }]
  },
  "requests": []
}
```

- `segments`: 원본 URL과 원본 기준 초. 여러 구간은 순서대로 이어 붙인다(구절 사이 숨 쉬는 틈에서 자르면 자연스럽다). `punches[].t`는 구간 시작 기준 초.
- `stacks`, `statusLines`, `lyrics`, `bands`, `flashes`, `dims`의 시간은 완성 영상 기준 초.
- `lyrics[].color`(`red`/`blue`)는 선택이다. 양교 곡을 한 영상에 담을 때 가사 점·선 색을 곡별로 바꾼다. 없으면 `spec.color`를 쓴다.
- stack 항목 스타일: `kicker`, `big`(줄바꿈 가능), `sub`, `tag`, `label`, `line`(가사 카드), `bar`.

## 렌더 규칙

- 결과: 1080×1920, 30fps, H.264/AAC, 약 -14 LUFS
- 인코딩: VideoToolbox가 있으면 하드웨어 디코딩·인코딩(H.264 16Mbps), 없으면 libx264 veryfast. 화면 문구 PNG는 프레임별로 병렬 렌더한다. 캐시된 원본 기준 1분짜리 릴스가 약 50초 걸린다. 새 구간은 4K 원본 받기 시간이 추가된다.
- 단계별 소요 시간은 `status.json`의 `timings`(sources, overlay, encode)에 남는다.
- 화면: 원본을 9:16으로 가운데 크롭하고, 구간 내내 천천히 줌인한다. punch 지점에서 줌 펀치(선택적으로 흔들림)를 준다.
- 색: 대비·채도 보정, 학교 색 톤(red/blue), 필름 그레인. 비네팅은 화면 문구 레이어에 함께 그린다. `lift`로 어두운 원본을 보정한다.
- 오디오: 구간마다 원음 음량을 맞춘 뒤 이어 붙이고 전체를 정규화한다.
- 화면 문구: Pretendard, 부드러운 페이드와 살짝 떠오르는 동작. 학교 색은 점·선·라벨에만 쓴다.

## 저장 위치

- 후보 데이터: `content/production/reels/<id>.json`
- 원본 구간·오디오 캐시: `.local/reel-sources/`
- 폰트 캐시: `.local/reel-fonts/` (Pretendard 정적 OTF, 없으면 자동으로 받는다)
- 렌더 결과와 상태: `.local/reel-renders/<id>/output.mp4`, `status.json`

## 실행 환경

```bash
brew install ffmpeg yt-dlp   # swift는 Xcode 명령줄 도구에 포함
```

영상 플랫폼의 스트림 형식이나 다운로드 정책이 바뀌면 원본 받기가 실패할 수 있다. 렌더러는 4K VP9 → 4K 기타 → 1080p 순서로 시도하고, 받은 구간이 짧으면 실패로 처리한다.
