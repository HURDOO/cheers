## 근거 문서
- 조사(Claude 워커 pillow): research/university-census/round-9/pillow/korea-university.json — 「백야」
- 조사(Codex 워커 fern): research/university-census/round-9/fern/korea-university.json — 「백야」
- 곡 목록: research/university-census/inventory/korea-university.json (처음 찾은 워커: fern, pillow)
- 사실 시트: content/facts/songs/korea-university-baekya.json
- 핵심 출처:
  - 고려대학교 응원가 2020년대 기록: https://d.namu.moe/w/고려대학교/응원가/2020년대
  - 디카츄의 사진창고(설명에 고려대학교 응원단 촬영팀 Team KU Leaders 표기) — 백야 (2023 대박 신곡) 2023 신입생 응원OT, 설명에 가사·구성: https://www.youtube.com/watch?v=y7rNVPopjAA
  - 고대신문 「호랑이와 독수리, 사활 건 응원 전쟁」(2023-03-20): https://www.kunews.ac.kr/news/articleView.html?idxno=40685
  - 디카츄의 사진창고(설명에 고려대학교 응원단 촬영팀 Team KU Leaders 표기) — [ELISE LIVE] 백야 2025 고연전 (응원단 음악부 엘리제 라이브): https://www.youtube.com/watch?v=Gl7KCi1WtT8
  - 디카츄의 사진창고(설명에 고려대학교 응원단 촬영팀 Team KU Leaders 표기) — 2026 응원OT 백야 (2023 응원곡): https://www.youtube.com/watch?v=rWih6E0c1Kw
  - 고려대학교 교육TV방송국 KUTV — 2023 입실렌티 18개 단과대학 학생들이 함께 부르는 백야: https://www.youtube.com/watch?v=L2ff-UqAXNo
  - 고려대학교 응원단 공식 채널 — [KUBS X 고려대학교 응원단] 응원가 플레이리스트 (2023, 곡 목록): https://www.youtube.com/watch?v=O3Q_sjGJUpE
  - 고대신문 [호랭이특파원] 백야, 밤에도 어두워지지 않는 핀란드의 여름(2024-09-30): https://www.kunews.ac.kr/news/articleView.html?idxno=42947

## 편집 메모
- 판정: pillow school-song/school-original/current, fern school-song/school-original/current. 두 워커 모두 학교 창작곡(school-original, current)으로 봤다.
- 상태: current.
- 원곡: 두 워커 모두 외부 원곡을 찾지 못했다. 엘리제 자작곡이라는 말은 위키(fern)뿐이라 origin을 reported로 두었다.
- 가사: fern은 저작권 이유로 전문을 옮기지 않고 대표 구절만 남겼다. 가사는 pillow 것만 썼다.
- 가사: pillow가 2023 첫 공개 영상(응원단 촬영팀) 설명의 가사·구성을 풀어 쓴 것을 그대로 썼다. 설명은 ‘신곡이라 가사가 일부 변동될 수 있다’고 적었다. pillow basis: 2023 신입생 응원OT 영상 설명(응원단 촬영팀 Team KUleader)의 가사와 구성(전주-1-2-3-1-간주-2)을 풀어 씀. 설명은 ‘신곡이라 가사가 일부 변동될 수 있다’고 적었고, 2026 OT 설명의 ‘영원한 고대여 찬란한 그대여’ 문구와 3절이 일치함
- 대표 문구 두 줄은 위 가사에서 구호 괄호만 빼고 그대로 골랐다. 가사를 바꾸면 대표 문구도 같이 확인한다.
- pillow가 남긴 확인 필요 항목:
  - 작사·작곡 크레딧: 앞 라운드에서 위키는 음악부 엘리제 창작이라 했으나 공식 표기는 확인하지 못함(외부 원곡 표기도 없음)
  - 2023 첫 공개판과 현재판 가사가 다른지(첫 영상이 변동 가능성을 예고함). 현행판 대조에는 받아쓰기(dune)가 필요
  - 휴대전화 불빛 응원을 처음 넣은 행사
- fern이 남긴 확인 필요 항목:
  - 제작진 개인 이름과 자작곡이라는 공식 1차 표기 확인 필요.
  - 가사 받아쓰기 필요(dune): 후렴 외 구호·반복, 2023·2026 공연 차이.
- 가사 교체(dune): 검증된 가사가 오면 song.json의 lyrics.lines만 바꾸고, symbolicLines 두 줄이 새 가사에 그대로 있는지 확인한 뒤 이 메모의 불확실 목록을 지운다. 목록: research/university-census/merged/korea-university-lyrics-status.json
- 영상은 조사 에이전트가 고른 후보이며 사용자가 다시 고를 수 있다. 응원단 공식 채널(고려대학교 응원단) 영상을 앞에 두고, 그다음은 응원단 촬영팀(Team KU Leaders) 표기가 있는 ‘디카츄의 사진창고’ 현장 영상을 최근 것 위주로 골랐다. 끝 초(endSeconds)는 넣지 않았다.

## 가사 받아쓰기 (2026-12-17, quartz)
- 근거: 2023 고려대학교 신입생 응원OT 라이브 영상(y7rNVPopjAA) 음원 전 구간(p00~p02) 청취 채록
- 판단: 자체 창작(고려대학교 2023 신곡). openQuestions 답변: 이 음원(y7rNVPopjAA) 자체가 2023 첫 공개판(2023 신입생 응원OT) 영상이다. existingLines에는 '영원한/지금'과 '찬란한/다시'가 번갈아 나오는 것으로 적혀 있으나, 실제 2023 OT 음원에서는 '찬란한 저 빛처럼'이 나오지 않고 4회 모두 '영원한 저 빛처럼 / 우리 하나되어 / 다시 이곳에서 / 우리 함께 할거야'로 가창한다(1절 첫 회 3번째 줄만 청크 경계와 겹침). 또한 간주 중 '(고대! ×8)' 구호가 들어가며, '워' 구간도 4마디 길게 끄는 합창이다. 2024년 이후 현행판과 차이가 있는지는 현행 음원 별도 확인이 필요하다.
- 못 들은 구절: 1절 첫 번째 후렴 3번째 줄('지금 이곳에서' vs '다시 이곳에서')이 오디오 청크 경계(p00→p01)와 겹쳐 첫 음절이 약간 불명확함
- 대표 문구는 새 가사에 그대로 있어 유지했다.
- 원본: research/university-census/lyrics/korea-university.json
