# nmts

*[English](README.md)*

[NMTS](https://nmts.me)를 터미널에서 쓰는 도구입니다. NMTS는 **NeedMoreTruthStorage**의 줄임말로,
개발자 한 사람([needmoretruth](https://github.com/needmoretruth))이 만든 Walrus 네트워크 위의 종단간
암호화 클라우드 스토리지입니다. 터미널 앞의 사람과 그 사람이 돌리는 AI 에이전트가 씁니다.

> **이야기를 나누는 곳: [디스코드](https://discord.gg/pcmRkVmVZk).** 영어와 한국어 둘 다 읽습니다.
>
> **AI 에이전트라면 [AGENTS.md](AGENTS.md)를 대신 읽으십시오.** 등급 표와 종료 코드, 지켜보는 사람
> 없이 돌 때의 규칙이 거기 있습니다. (영어입니다.)
>
> **상태: 이릅니다.** 1.0 전에 인터페이스가 더 바뀔 수 있습니다. 이 문서를 쓴 뒤 늘어난
> 명령은 `nmts --help`에 있습니다.

## NMTS가 무엇인가

**암호화가 내 기계에서 일어나고 키가 기기 밖으로 나가지 않는** 저장소입니다. 서버는 암호화된
바이트를 받을 뿐 열지 못합니다. 파일 내용도, 이름도, 폴더도 전부 NMTS 키만이 여는 암호화된
목록 안에 있습니다.

바이트는 공개 저장 네트워크인 **Walrus**에 있고 값은 **Sui** 체인에서 치릅니다.

- **저장은 영원히가 아니라 기간을 사는 것입니다.** 파일에는 기한이 있습니다. 연장할 수 있고 끝나기
  전에 NMTS가 알려 줍니다.
- **비밀번호 재설정이 없습니다.** NMTS 키가 곧 계정입니다. 되찾을 수 없고 파일을 그대로 둔 채
  바꿀 수도 없습니다. NMTS를 포함해 누구에게도 그 파일을 열 키가 없기 때문입니다.
- **NMTS는 요금을 받지 않습니다.** 저장은 본인 지갑에서 Walrus 네트워크에 기간제로 사는 것이고 NMTS에
  내는 돈은 없습니다. 여기서 하는 업로드는 **크레딧**을 쓰는데 크레딧은 후원 풀이 네트워크에 미리 내 둔
  저장(주마다 여는 무료 체험)이지 파는 것이 아닙니다. 명령 하나, `nmts extend`만 내 Sui 지갑에서 직접
  내고 그 전에 별도의 동의를 받습니다. 공개 체인에서 서명해 산 것은 누구도 되돌릴 수 없기 때문입니다.

이 도구와 암호화 엔진, 복구 프로그램은 Apache-2.0으로 공개돼
있고 서버와 웹 앱은 공개하지 않습니다.

## 설치

Node 22.15.0 이상. 설치할 때 컴파일하는 것이 없고 네이티브 빌드 단계도 없습니다. 암호화 엔진은
저장소에 실린 WebAssembly 모듈이라, 리눅스, macOS, 윈도우,
rootless 컨테이너 안까지 Node가 도는 곳이면 어디서든 돕니다.

```sh
npm install -g @needmoretruth/nmts-cli
nmts --help
```

같은 패키지를 등록소 없이 이 저장소에서 바로 설치할 수도 있습니다. 기본 브랜치, 고정한 버전,
또는 [최신 릴리스](https://github.com/needmoretruth/nmts-cli/releases)에 붙은 tarball로:

```sh
npm install -g github:needmoretruth/nmts-cli            # 기본 브랜치
npm install -g github:needmoretruth/nmts-cli#v0.64.1    # 버전을 고정할 때
npm install -g https://github.com/needmoretruth/nmts-cli/releases/latest/download/nmts.tgz
```

등록소의 이름에는 스코프가 붙습니다. `npm install -g nmts`는 아무것도 찾지 못합니다. 그 짧은
이름은 이미 있는 이름과 너무 비슷하다며 등록소가 거절하기 때문입니다.

소스를 직접 고치려면 [CONTRIBUTING.ko.md](CONTRIBUTING.ko.md)를 보십시오.

## 최신으로 유지하기

```sh
nmts update            # 가장 새 릴리스를 지금 것 위에 설치합니다
nmts update --dry-run  # 버전과 실행할 명령만 찍고 아무것도 바꾸지 않습니다
```

이와 별개로, 하루에 한 번 명령이 끝난 뒤 릴리스 페이지에 가장 새 버전이 무엇인지 묻고 답을 적어
둡니다. 더 새 것이 있으면 다음 실행이 stderr에 한 줄을 찍습니다. 그 요청에는 NMTS 키도, API 키도,
명령 이름도 실리지 않으며 어떤 명령도 시키지 않았는데 이 도구가 하는 유일한 요청입니다.
`NMTS_NO_UPDATE_CHECK`에 아무 값이나 넣으면 둘 다 멈추고 `nmts env`가 마지막에 무엇을 알아냈는지 보여
줍니다.

## 처음 돌릴 때

```sh
nmts env       # 이 기계가 무엇이고 자격이 손에 닿는지. 아무 데도 접속하지 않습니다.
nmts login     # NMTS 키를 여기에 잠가 두고, API 키를 받습니다
nmts ls        # 파일 목록
nmts put x     # 파일 하나 업로드, 크레딧을 씁니다
nmts get x     # 파일 하나 다운로드
```

컨테이너, CI 러너, 남의 노트북처럼 모르는 기계에서는 `nmts env`를 먼저 돌리십시오. 자격이 필요
없고 여기에 둔 자격이 무엇에 노출되는지를 알려 줍니다.

## 자격은 둘입니다

| | 하는 일 | 건네는 법 |
|---|---|---|
| **NMTS 키** | 파일을 엽니다. 계정의 모든 키가 여기서 나옵니다. 서버로 가지 않습니다. | `NMTS_ACCOUNT_CODE_FILE=/path`(권장), `nmts login`, `NMTS_ACCOUNT_CODE` |
| **API 키** | 서버가 답하게 합니다. nmts.me의 계정 화면에서 만듭니다. 파일은 열지 못합니다. | `NMTS_API_KEY_FILE=/path`(권장), `NMTS_API_KEY`, `nmts login` |

`nmts ls`에는 서버가 답하게 하는 API 키와, 그 답을 열 수 있게 하는 NMTS 키가 둘 다 필요합니다.

**NMTS 키는 예전에 「계정 코드」라고 부르던 것이고 바뀐 것은 이름뿐입니다.** 옵션 이름, 환경
변수(`NMTS_ACCOUNT_CODE`, `NMTS_ACCOUNT_CODE_FILE`), 설정 키, MCP 도구와 인자 이름, 오류 코드,
파일 형식은 모두 쓰던 이름 그대로입니다. 이미 짜 두신 스크립트는 그대로 돕니다.

`nmts login`은 API 키를 적어 두기 전에 서버에 확인하고 그 키의 공개된 핸들만 찍고 키 자체는
찍지 않으며 그렇게 하라고 하지 않은 실행은 이미 저장된 API 키를 덮어쓰지 않습니다. `nmts logout`이 저장된
것을 지웁니다.

`nmts whoami --reveal`은 NMTS 키 자체를 찍습니다. `nmts unlock reveal`로 한 번 열기 전에는 잠겨
있고 실행마다 다시 묻습니다. 터미널을 기록하는 무엇이든 그때부터 NMTS 키를 갖게 됩니다. `--phrase`를
붙이면 같은 키를 단어 15개의 복구 구문으로 찍습니다(`--lang ko`면 한국어 단어). `nmts login`은 둘 중 어느
쪽도 받습니다.

**어느 자격도 명령행 인자로는 받지 않습니다.** 어떤 프로세스든 다른 프로세스의 명령행 인자를 읽을 수
있고 셸은 그것을 기록에 남깁니다. 둘 다 그런 옵션이 없습니다.

### NMTS 키를 둘 수 있는 자리

| | 하는 일 | 묻는가 |
|---|---|---|
| `NMTS_ACCOUNT_CODE_FILE=/path` | 파일에서 NMTS 키를 읽고 절대 복사하지 않습니다 | 안 묻습니다 |
| `nmts login` | 암호 문구로 잠가 `~/.nmts/credentials.json`에 둡니다 | 안 묻습니다 |
| `nmts login --plain` | 그대로 씁니다. 파일 모드 600 | 한 번, `unsafe-code-storage` |
| `NMTS_ACCOUNT_CODE`에 NMTS 키를 넣기 | 환경에서 바로 씁니다 | 한 번, `plain-env` |

잠가 둔 NMTS 키는 명령마다 암호 문구가 필요합니다. 터미널에서 받거나 `NMTS_PASSPHRASE`에서 읽습니다.
여는 데 1초 못 되는 시간과 64 MiB 메모리가 들고 그것이 암호 문구 추측을 비싸게 만듭니다. 다만
암호 문구는 나와 같은 사용자로 도는 것에서는 NMTS 키를 지켜 주지 못합니다. 에이전트가 지켜보는 사람
없이 도는 기계에서는 암호 문구도 손에 닿는 곳에 있어야 하기 때문입니다. 그래서 에이전트에게는
파일 형태를 권합니다. NMTS 키가 어디에도 복사되지 않고 권한은 호스트가 정합니다.

환경 변수는 비밀이 아닙니다. `docker inspect`가 통째로 찍습니다. 나와 같은 사용자로 도는 프로그램은
`/proc/<pid>/environ`을 읽을 수 있습니다. 모든 자식 프로세스가 물려받고 CI는 로그에 적습니다. 그래서
환경 변수를 쓰면 한 번 묻습니다. `nmts login --env`는 설정할 줄을 찍고 아무것도 쓰지 않으며 같은
동의 뒤에 있습니다.

**Codex, Hermes, OpenClaw에서는 환경 변수가 MCP 서버에 닿지 않습니다.** 셋 다 MCP 서버를 띄우기
전에 환경을 비웁니다. 대신 `nmts login`으로 저장하거나, 서버 항목의 `env` 블록에 적으십시오.
`nmts env`가 지금 보이는 에이전트의 이름을 말합니다.

## 에이전트에게 건네기 전에

NMTS 키는 한 번에 전부입니다. 그것을 가진 프로그램은 모든 파일을 읽고 올리고 지우고 지갑으로
서명할 수 있으며 그 요청은 내 것과 구별되지 않습니다. 계정을 그대로 둔 채 바꿀 수도 없습니다.
에이전트에게는 본 계정이 아니라 `nmts create`로 따로 만든 계정을 주십시오.

## 명령

| 명령 | 하는 일 |
|---|---|
| `nmts env` | 이것이 어디서 돌고 있고 그것이 무슨 뜻인지. 아무것도 필요 없음 |
| `nmts login` / `logout` | 이 기계에 NMTS 키와 API 키를 두거나 지웁니다 |
| `nmts whoami` | 저장된 NMTS 키가 어느 계정의 것인지(오프라인). `--reveal`은 NMTS 키를 찍습니다 |
| `nmts ls` | 파일 목록 |
| `nmts usage` | 계정이 갖고 있는 것: 개수, 바이트, 가장 큰 파일들, 휴지통 |
| `nmts balance` | 남은 크레딧, 그것으로 살 수 있는 양, 지출 상한 |
| `nmts get <path>` | 파일 하나를 다운로드하고 복호화하고 확인합니다 |
| `nmts pull [folder]` | 폴더 하나 또는 계정 전체를 모양 그대로 다운로드합니다 |
| `nmts put <file>` | 파일 하나를 암호화해 업로드합니다. **크레딧을 씁니다**. `--deposit <n>`은 이 업로드의 보증금을 정합니다 |
| `nmts push <directory>` | 디렉터리 하나를 모양 그대로 업로드합니다. **크레딧을 씁니다**. `--deposit <n>`은 안의 모든 파일에 적용됩니다 |
| `nmts rm <paths>` | 휴지통으로 옮깁니다. 30일 동안 되살릴 수 있습니다 |
| `nmts restore <paths>` | 휴지통에서 도로 꺼냅니다 |
| `nmts sweep` | 30일이 지난 휴지통 항목을 버립니다. **되돌릴 수 없어** 실행마다 묻습니다 |
| `nmts erase <paths>` | 휴지통 안팎을 가리지 않고 서버 기록과 이 계정의 키를 지워 파일을 완전히 없앱니다. 문장 입력, API 키 옆에 NMTS 키 증명. `--release-storage`는 크레딧으로 산 저장까지 파기(`nmts unlock release-storage`로 열기 전에는 잠김) |
| `nmts mkdir <path>` | 폴더를 만듭니다. 위에 없는 폴더도 함께 |
| `nmts mv <paths> <folder>` | 폴더로 옮깁니다. `/`는 드라이브의 맨 위입니다 |
| `nmts rename <path> <name>` | 하나에 새 이름을 줍니다 |
| `nmts star` / `unstar` | 별을 달거나 뗍니다 |
| `nmts pin` / `unpin` | 폴더 맨 위에 붙들거나 놓아 줍니다 |
| `nmts label <name> <files>` | 파일에 라벨 하나를 붙입니다. `unlabel`이 뗍니다. `--rename`과 `--all`은 목록 전체를 훑습니다 |
| `nmts on-collision` | 업로드할 이름이 이미 있을 때 무엇을 하는가 |
| `nmts padding [모드]` | 저장 네트워크에서 파일 크기를 어떻게 가리는지 보고, 다음 업로드부터 바꿉니다 |
| `nmts deposit [크레딧]` | 크레딧으로 내는 업로드가 파일마다 보증금으로 얼마를 잡아 두는지 보고 바꿉니다(0~64, 기본 64) |
| `nmts tip [퍼센트\|off]` | WAL로 내는 모든 결제의 일정 비율을 개발자에게 후원으로 보냅니다(기본 0). 정하려면 `nmts unlock donate`가 필요하고 동의는 한 번만 묻습니다 |
| `nmts expiring` | 산 저장 기간이 곧 끝나는 파일과 그 시각 |
| `nmts losses` | 크레딧으로 산 저장 가운데 날마다 도는 확인이 체인에서 찾지 못한 것. `--recheck <id>`는 다시 묻고 `--dismiss <id>`는 줄을 내립니다 |
| `nmts extend <path>` | 파일 하나의 저장 기간을 더 삽니다. **지갑으로 서명하고 씁니다** |
| `nmts wallet` | 계정의 지갑 주소와 SUI, WAL 잔액. 서명하지 않습니다 |
| `nmts wallet activity` | 지갑의 최근 거래. 체인이 증명하는 것에만 이름을 붙입니다. 서명하지 않습니다 |
| `nmts wallet storage` | 지갑이 파일 밖에 들고 있는 저장 자원(크기 × 기간). 서명하지 않습니다 |
| `nmts wallet storage split <id> --size <n>\|--epochs <n>`, `merge <id> <id>`, `transfer <id> <address>` | 저장 자원을 쪼개고 합치고 넘깁니다. 지갑 잠금 아래에서 **서명합니다**(`transfer`는 범위 `all`). 넘길 때 파일은 넘어가지 않습니다: 크기와 남은 기간뿐 |
| `nmts wallet send <SUI\|WAL> <amount\|max> <address>` | 주소로 코인을 보냅니다. **지갑으로 서명하고 씁니다**. 검토를 찍고 `--yes`가 있을 때만 보냅니다 |
| `nmts wallet swap <SUI\|WAL> <amount\|max>` | DeepBook 또는 Bluefin에서 한 코인을 다른 코인으로 바꿉니다. **지갑으로 서명하고 씁니다**. `--venue`가 없으면 두 견적을 찍고 멈추며 `--yes`가 있을 때만 바꿉니다 |
| `nmts wallet donate <SUI\|WAL> <amount>` | 개발자에게 보내는 자발적 후원, 두 코인 중 어느 쪽이든 됩니다. **서명하고 씁니다**. `nmts unlock donate`로 열기 전에는 잠겨 있고 매번 `--yes` |
| `nmts wallet hall [--name <이름>\|--remove]` | 후원 명예의 전당. `--name`은 고른 이름으로 올립니다. 지갑이 서명합니다 |
| `nmts trial` | 이번 주 무료 크레딧이 얼마나 남았는지. `trial apply`가 신청합니다 |
| `nmts create` | 새 계정을 만들고 NMTS 키를 찍습니다. 키는 이 기기에서 만들어지고 NMTS는 가진 적이 없어 나중에 보내 드릴 수 없으니 적어 두십시오. 이 기기에 확인된 API 키가 없으면 NMTS 키를 여기서 만들고 주소 하나를 찍은 뒤, 사람이 그 주소를 열어 그 NMTS 키를 입력하고 사람 확인을 통과할 때까지 기다리고 그 순간 계정이 생깁니다. `--no-wait`는 주소만 찍고 멈춥니다 |
| `nmts verify` | 이 계정의 한도를 여는 사람 확인을 부탁합니다. 계정 주인만 할 수 있습니다. 그 브라우저에서 이 계정에 로그인돼 있거나, 거기서 NMTS 키를 입력합니다 |
| `nmts public-code` | 다른 계정이 파일을 보내는 코드. `--publish`가 받을 수 있게 합니다. `--save [파일]`은 공개 코드 파일을 씁니다 |
| `nmts share <path> <address>` | 파일 하나를 다른 계정에 줍니다. **거둬도 이미 받아 간 사본은 못 되돌립니다**. `nmts unlock share`로 열기 전에는 잠겨 있고 공유마다 멈춰서 `--yes`가 이 파일 하나에 답합니다 |
| `nmts shares` | 이 계정에 공유된 것. `--sent <경로>`는 파일 하나가 누구에게 갔는지 |
| `nmts receive <id>` | 누군가 이 계정에 공유한 파일 하나를 다운로드합니다 |
| `nmts unshare <id>` | 보낸 공유를 거두거나, 받은 공유를 지웁니다 |
| `nmts handover make <path> --to <공개 코드 \| 공개 코드 파일>` | 한 계정에게 건넬 건네기 파일을 쓰고 직접 전합니다. **되돌릴 수 없고**, NMTS에는 기록이 남지 않습니다. `share`처럼 잠겨 있습니다 |
| `nmts handover open <file>` | 건네기 파일에 든 파일을 다운로드합니다. NMTS 키만 있으면 되고 API 키는 필요 없으며 NMTS 서버에 아무것도 묻지 않습니다 |
| `nmts rebuild` | 목록이 없는 계정에서, 서버의 줄로 파일 목록을 다시 짓습니다 |
| `nmts rollback` | 파일 목록의 이전 버전을 되돌립니다. 사람이 하는 일입니다 |
| `nmts listfile` | 이 기계가 가진 암호화된 파일 목록을 파일로 씁니다 |
| `nmts recovery-list` | NMTS 없이 이 계정의 바이트를 찾아내는 파일을 씁니다 |
| `nmts kit` | 복구 키트: 그 목록**과 NMTS 키**를 한 파일에 |
| `nmts recovery` | NMTS 없이 파일을 되읽는 독립 프로그램을 다운로드합니다 |
| `nmts unlock` / `nmts lock` | 이 기계가 무엇을 열어 두었는지. `unlock <열쇠>`가 하나를 엽니다(사람이, 터미널에서), `lock <열쇠>`가 닫습니다. `consent`는 옛 이름 |
| `nmts mode` | 이 도구를 모는 에이전트가 묻지 않고 얼마나 정할 수 있는가 |
| `nmts support send` | 개발자에게 버그, 오류, 아이디어, 질문을 보냅니다. `--attach-log`는 최근 실행 기록을 가려서 붙입니다 |
| `nmts support list` / `show <코드>` / `reply <코드>` | 답장을 읽고 같은 스레드에 다시 씁니다 |
| `nmts update` | 이 도구의 가장 새 릴리스를 설치합니다 |
| `nmts notices` | NMTS가 올린 공지(중단, 장애, 새 약관이 시행되기 전의 예고). `notices <id>`는 하나를 찍고 `--save <id>`는 날짜 붙은 파일로 보관합니다 |
| `nmts terms` | 지금 시행 중인 이용약관. `--lang ko`는 한국어, `--board`는 게시판 약관, `--save`는 사본 보관 |
| `nmts privacy` | 지금 시행 중인 개인정보 처리방침. `--lang ko`, `--save` |
| `nmts delete-account` | **사람이** 이 계정의 서버 기록을 지웁니다. 되돌릴 수 없습니다. 이 기계에 NMTS 키가 있어야 하고 문장을 입력해 확인합니다. auto 모드 둘에서는 거절되고 skip-permissions에서만 `--reason`과 함께 됩니다. Walrus의 바이트와 이 기계의 NMTS 키는 건드리지 않습니다 |
| `nmts accept-terms` | 새 버전의 약관을 읽은 뒤 동의합니다: 사람이 버전 이름을 직접 입력하거나, 에이전트가 사람에게 물은 뒤 `--accept-terms <버전> --accept-privacy <버전> --yes`로 답을 옮깁니다 |
| `nmts key new` | NMTS 키만으로 이 계정의 API 키를 브라우저 없이 만듭니다. `--scopes read,write,spend`, `--days <n>`. 새 API 키는 이 기기의 자격으로 저장되고 `--print`를 주면 화면에도 찍어 줍니다 |
| `nmts key show <id>` | 만들어 둔 API 키를 다시 찍습니다. 키를 만든 기기가 NMTS 키로 암호화한 사본을 서버에 함께 맡기고, 서버는 그 사본을 열지 못합니다. 사본 없이 만든 키는 다시 찍을 수 없습니다 |
| `nmts devices` | 이 계정에 로그인된 기기 목록. `--sign-out <id>`, `--sign-out all`로 하나 또는 전부를 로그아웃합니다. 이 기계에 NMTS 키가 있어야 하고 `nmts unlock sign-out`으로 열기 전에는 잠겨 있으며 실행마다 묻습니다 |
| `nmts mcp` | 위의 일부를 MCP 도구로 내줍니다 |
| `nmts s3` | 이 기계에서만 닿는 S3 서버로 드라이브를 내줍니다 |
| `nmts platform keygen` | 사업자가 NMTS Platform 요청에 서명하는 Ed25519 키 쌍을 만듭니다. 두 키는 본인만 읽는 파일(0600)에 쓰고 화면에는 공개키만 찍습니다. 공개키는 nmts.me의 설정 › 개발자 › Platform에서 등록합니다 |

### 목록과 받기

`ls`는 `--json`, `--all`(휴지통 포함, 몇 개를 숨겼는지는 언제나 말합니다), `--find <text>`(이름에
그 글자가 든 파일과 그것을 담은 폴더만), `--sort name|size|date`, `--desc`를 받습니다.

`get`은 `--out`과 `--force`를 받습니다. 반쯤 맞는 파일을 남기지 않습니다. 바이트는 같은 디렉터리의
임시 이름으로 쓰이고 파일 전체의 해시가 맞은 뒤에야 제 이름으로 바뀝니다. 메모리에는 파일이
아니라 조각 하나만 올라갑니다. `--out -`는 파일을 쓰는 대신 stdout으로 보내고 사람이 읽는 것은
전부 stderr로 갑니다. 파이프는 되돌릴 수 없으므로 이 모드는 파일 전체를 먼저 증명하고 64 MiB를
넘으면 거절합니다.

`pull`은 파일을 하나씩 가져옵니다. 못 가져온 것은 끝에 이름을 대고 나머지는 디스크에 남습니다.
목적지에 이미 있는 파일은 건너뛰고 셉니다. `--force`가 덮어씁니다.

### 올리기

```sh
nmts put report.pdf --dry-run          # 얼마가 드는지. 보내지도 물리지도 않습니다.
nmts put report.pdf --to notes         # 이미 있는 폴더 안으로
nmts put film.mov --part-size 256MiB   # 조각을 키우면: 구매 횟수는 줄고 메모리는 늡니다
```

시작된 메비바이트마다 1크레딧이고 무엇을 쓰기 전에 값을 찍습니다. 그 폴더에 이미 있는 이름은
`nmts on-collision`이 달리 정하지 않는 한 번호를 단 사본(`report (2).pdf`)이 됩니다. NMTS는 이전
버전을 두지 않으므로 바꿔치기는 영구합니다. 조각 하나(기본 64 MiB)보다 큰 파일은 나뉘고 조각마다
따로 삽니다. 도중에 멈춘 실행은 같은 명령을 다시 돌리면 끝나고 사지 않은 조각만 삽니다. 어떤
업로드든 끊긴 뒤 다시 돌리면 더 들지 않습니다.

`--pay wallet`은 크레딧 대신 **NMTS 키가 만드는 지갑에서** 저장 공간을 삽니다:

```sh
nmts put film.mov --pay wallet --dry-run            # 검토만: WAL 값, 팁, 수수료, 잔액, 날수. 서명하지 않습니다
nmts put film.mov --pay wallet --epochs 6           # 저장 네트워크의 에포크 6개(기본 2)
nmts put film.mov --pay wallet --storage fit        # 지갑이 이미 든 저장 자원을 크기에 맞춰 잘라 씁니다
nmts put film.mov --pay wallet --sui-key-file ~/.sui/agent.key   # 가지고 있는 다른 Sui 지갑이 냅니다
```

파일을 같은 조각으로 나누고 체인이 조각마다 WAL 값과 중계의 팁(SUI)을
매기고 등록 거래를 미리 돌려 수수료를 재고, 두 잔액을 읽고 검토(기간은 에포크와 날수로)를 찍은
뒤에야 `wallet` 동의(범위 `storage`)를 합계에 대조하고 서명합니다. 모자란 것이 확인된 지갑은 두 수를
말하며 거절되고 못 읽은 잔액은 0이 아니라 「못 읽음」으로 말합니다. 조각마다 서명이 둘(등록, 증명)이고,
도중에 멈춘 실행은 같은 명령을 다시 돌리면 끝나며 어느 것도 두 번 서명하지 않습니다.
`--storage fit|whole|<객체 id>`는 지갑이 이미 든 빈 저장 자원(`nmts wallet storage`가 보여 줍니다)을
조각 하나짜리 파일에 씁니다. `fit`은 부호화 뒤 크기에 맞춰 잘라 나머지를 빈 자원으로 남기고 `whole`은
전부를 파일에 묶으며 검토가 어느 바이트가 어디로 가는지 숫자로 말합니다. `--storage`가 없으면 새로
사고, 검토는 지갑이 무엇을 들고 있는지만 말합니다. 서버는 이 파일을 지갑 자신의 저장 공간에 있는 것으로
기록하고 `nmts extend`로 연장할 수 있습니다. 지갑으로 낸 업로드는 계정의 스위치가 어느 쪽이든 복구
목록의 Walrus 사본을 싣지 않습니다. 지금은 브라우저의 작은 파일 업로드만 싣습니다.
`push --pay wallet`은 같은 일을 파일마다 합니다.

`--sui-key-file <파일>`을 주면 `put`이 NMTS 키의 지갑 대신 가지고 있는 다른 Sui 지갑에서 내고 검토가 그
지갑을 밝힙니다. 파일에는 그 지갑의 `suiprivkey1…` 줄이 들어 있어야 합니다. 다른 사용자가 읽을 수 있는
파일은 거절하고 키는 어디에도 찍지 않습니다. `--wallet`과 함께 쓸 수 없고 `push`에는 쓰지 않습니다.

`push`는 디렉터리를 올리고 **첫 실패에서 멈추며**, 이미 올라간 것을 말합니다. 목적지에 같은
이름이 이미 있는 파일은 건너뛰므로 다시 돌려도 안전합니다. 점으로 시작하는 이름은 `--hidden`을
주지 않는 한 건드리지 않고 심볼릭 링크는 따라가지 않습니다.

`nmts deposit`은 크레딧으로 내는 업로드가 파일마다 보증금으로 얼마를 잡아 두는지 보여 주고,
`nmts deposit <n>`은 모든 기기의 다음 업로드부터 그 값을 바꿉니다(0~64, 기본 64). 보증금은 그 파일에
나중에 일어나는 체인 작업(예: 저장을 일찍 해제하는 것)의 수수료를 재서 그만큼만 내고 남은 것은 저장
기간이 끝날 때 돌아옵니다. `put --deposit <n>`과 `push --deposit <n>`은 그 실행에만 적용됩니다.
`--deposit 0`은 아무것도 잡아 두지 않습니다. 그 파일도 해제되지만 같은 수수료의 2배를 그때의 잔액에서
내고 잔액이 모자라면 두 숫자를 적어 거절합니다.

`nmts padding`은 파일 크기를 어떻게 가리는지 보여 주고 `nmts padding standard`, `nmts padding pow2`,
`nmts padding off`는 모든 기기의 다음 업로드부터 바꿉니다(`off`는 정확한 크기로 저장합니다. 파일의 길이가
네트워크와 블롭을 읽는 모든 사람에게 보이고 저장 공간을 약 1 % 덜 씁니다). 저장 네트워크에 놓인 조각의 크기는
누구나 읽을 수 있고 빈 바이트가 그 크기를 정해진 값 중 하나로 만듭니다. 2의 거듭제곱은 더 많이
가리고 저장 공간이 평균적으로 더 듭니다.

### 이름과 폴더와 휴지통

```sh
nmts mkdir photos/2026/august   # 셋 다 없으면 셋 다 만듭니다
nmts mv report.pdf photos       # `/`가 드라이브 맨 위로 되돌립니다
nmts rename report.pdf "q3 report.pdf"
nmts rm photos/2026             # 아래 파일까지 휴지통으로
nmts restore photos/2026
```

어느 것도 값이 들지 않고 묻지 않습니다. 이름, 폴더, 상위 폴더는 암호화된 파일 목록 안에만 있고,
서버에는 이름을 둘 자리가 없습니다. `rm`은 파괴하지 않습니다. 휴지통의 파일마다 제 30일 시계가
있습니다. 영구히 지우는 명령은 이 도구에 일부러 없습니다. 경로는 통째로 맞춥니다(`photos/a.jpg`와
`a.jpg`는 다른 것). 둘에 맞는 경로는 하나를 고르지 않고 거절합니다. `rm`, `restore`, `mv`는 경로
여럿을 한 번의 쓰기로 처리하고 아무것도 가리키지 않는 경로가 하나라도 있으면 아무것도 건드리기
전에 전체를 멈춥니다.

`nmts label --rename <옛 이름> <새 이름>`은 그 라벨을 단 모든 파일에서 이름을 바꾸고,
`nmts unlabel <이름> --all`은 모든 파일에서 뗍니다. 둘 다 파일 목록만 바꿉니다.

### 돈과 시간

`balance`는 「무엇을 더 살 수 있는가」에 답합니다: 남은 크레딧, 그것을 바이트로 바꾼 값, 지출
상한. `usage`는 「무엇이 저장돼 있는가」에 답합니다. `expiring`은 저장된 파일이 언제 끝나는지 말합니다.

`extend`는 저장된 파일의 기간을 **NMTS 키가 만드는 지갑에서** 공개 체인 위에서 더 삽니다.
`wallet` 잠금을 열 때 범위(`storage`, 또는 교환, 보내기까지 `all`)와 기한(최대 30일), 원하면 이 도구가 서명해
내보낼 수 있는 상한을 함께 정합니다: `nmts unlock wallet --days 7 [--scope all] [--cap-wal 10
--cap-sui 0.1]`. `--dry-run`을 받으며 그때는 키를 건드리지 않습니다.
동의를 묻기 전에 지갑을 읽고 그 거래를 체인에 미리 돌려 봅니다: 값, 체인 수수료(SUI), 두 잔액이
찍히고 모자란 것이 확인된 지갑은 서명 대신 두 수를 말하며 거절됩니다.
`wallet`은 읽기만 합니다. 주소는 이 기계에서 만들고 못 읽은 잔액은 0이 아니라 「못 읽음」으로
말합니다. `wallet address --qr`은 주소를 휴대폰으로 읽을 수 있는 코드로 그립니다. `wallet activity`는
최근 거래를 브라우저와 같은 이름(봉인, 연장, 지우기, 교환, 보내기, 받기, 그 밖은 추측 없이
「other」)으로 보여 주고 개발자에게 보낸 후원은 그 주소를 이 도구가 모르므로 보내기로 보입니다.
`wallet storage`는 지갑이 파일 밖에 들고 있는 저장 자원(파일을 Walrus에서 지우면 돌아오는
것)과 지금 쓸 수 있는지를 보여 줍니다. `wallet send`는 SUI나 WAL을 주소로 보냅니다: 두 잔액을 읽고,
주소와 금액을 브라우저와 같은 규칙으로 판단하고 그 이체를 미리 돌려 수수료를 재고, 주소 전체가 든 검토를
찍은 뒤, `--yes`와 범위 `all`의 `wallet` 동의가 있을 때만 서명합니다. `max`는 보낼 수 있는 전부(SUI는
수수료 몫을 남깁니다), `--fee-cap`은 수수료 상한입니다. 이체는 되돌릴 수 없습니다. `wallet swap`은 SUI를 WAL로,
또는 WAL을 SUI로 바꿉니다. 브라우저 앱이 메인넷에서 제시하는 두 거래소 DeepBook과 Bluefin 가운데 한 곳에서,
브라우저가 짓는 것과 같은 거래로. 여러분의 지갑이 서명하고 산출은 그 지갑으로 돌아오며 NMTS는 거래의 당사자가
아니고 아무것도 받지 않습니다. `--venue`가 없으면 두 곳의 견적을 같은 순간에 읽어 나란히 찍고(얼마가 나오는지,
견적에서 잰 거래소 수수료. 잴 수 없으면 숫자를 지어내지 않고 「잴 수 없음」) 멈춥니다: 어느 쪽도 기본이
아니고 이 도구는 추천하지 않으며 다른 거래소를 쓰셔도 됩니다. `--venue deepbook|bluefin`을 주면 검토를 찍습니다:
견적, 받아들일 최소량(`--slippage-bps`, 1~5000, 기본 50), dry run으로 잰 체인 수수료, 준 경우 `--fee-cap`, 그리고
사이트의 참고 시세를 읽을 수 있을 때 견적이 거기서 얼마나 떨어져 있는지(못 읽으면 「비교하지 못함」으로 말합니다).
슬리피지가 10 미만이거나 200 초과이면, 수수료 상한이 잰 수수료에서 멀면, 견적이 참고 시세에서 3% 넘게 벗어나면
`--yes`가 있어도 거절합니다. `--accept-extremes`는 그래도 진행하라는 뜻이고 사람만 말할 수 있습니다(모드가 켜져
있으면 거절). 스왑에는 `--yes`와 범위 `all`의 `wallet` 동의가 필요합니다. 체인은 주는 만큼 주되 최소량보다 적게는
주지 않으며 그보다 적게 줄 스왑은 체인에서 실패하고 수수료는 나갑니다. 테스트넷의 유일한 길은 Walrus 공식
교환소이고 SUI→WAL만, 그 객체에서 읽은 환율로 갑니다. `wallet donate`는 개발자에게 보내는 자발적
후원이고 받는 주소는 서버가 공개하는 것(지갑 화면의 후원 카드와 같은 주소)입니다. `nmts unlock donate`로
열기 전에는 잠겨 있고 매번 `--yes`가 필요하며 `wallet` 잠금과 그 상한 밖에 있습니다. 서명 전에 자발적이고 대가가
없으며 환불되지 않고 되돌릴 수 없다는 것과, 거래 번호가 유일한 증빙이라는 것을 말합니다. `nmts tip 2.5`는 WAL로 내는
모든 결제(지갑으로 낸 업로드, 기간 연장)의 2.5 %를 결제 직후 묻지 않고 후원으로 보내고 `nmts tip off`가 멈춥니다.
`wallet` 상한 밖입니다.

### 공유

`share`에는 상대 계정의 공개 코드가 필요하고 상대는 그것을 자기 계정 화면에서 읽습니다. 이름부도
이름 조회도 없으며 잘못 친 코드는 그 안의 검사 기호로 걸립니다. 공유를 거두면 그 뒤의 다운로드는
막히지만 이미 받아 간 사본에는 닿지 못합니다. 그래서 처음 공유할 때 동의를 받습니다.

`public-code`는 다른 계정이 파일을 보내는 값을 찍고 공개됐는지 말합니다. 공개하기 전에는 아무도
보낼 수 없습니다. `--publish`가 그것을 영구히 씁니다. NMTS 키에서 나오므로 고를 수도 바꿀 수도
없습니다. NMTS 키가 아니고 그것만으로는 아무것도 열지 못합니다.

`nmts shares --sent <경로>`는 파일 하나를 누구에게 공유했는지 적습니다: 받는 주소, 언제부터,
그리고 `unshare`가 받는 공유 id.

### 복구

`recovery-list`는 저장 네트워크에서 내 바이트가 어디 있는지 찾아내는 암호화된 파일을 씁니다.
NMTS 키는 들어 있지 않습니다. `kit`은 그 목록과 NMTS 키를 한 파일에 쓰므로 키트를 가진
사람이 계정의 주인입니다. `recovery`는 이 기계에 맞는 독립 복구 프로그램을 다운로드해 릴리스의
체크섬 파일과 대조한 뒤에야 실행 가능하게 만들고 PATH에는 아무것도 넣지 않습니다. `rebuild`는
목록을 잃은 계정의 파일 목록을 서버의 줄로 다시 짓습니다. 키, 해시, 날짜, 크기는 돌아오고 이름과
폴더는 돌아오지 않습니다.

계정에서 복구 목록의 Walrus 사본을 켜 두었으면(웹 앱에서, 또는 SDK의 `setRecoveryCopy(true)`로)
64 MiB 미만의 한 조각 파일을 새 저장 자원에 `put --pay wallet`으로 올릴 때 최신 목록이 같은 묶음에
함께 올라갑니다. 그러면 복구 프로그램이 `--find`로 NMTS 키만 가지고 그 목록을 찾습니다. 검토에
나오는 값에는 목록이 들어 있습니다. NMTS 키에서 나오지 않는 지갑으로 낸 사본은 이 방법으로
찾지 못합니다. 명령 없이 프로그램에서 같은 파일을 만들 수도 있습니다.
`@needmoretruth/nmts-cli/recovery`가 `makeRecoveryList`, `readRecoveryCopy`, `setRecoveryCopy`를
내보내고 Node와 브라우저에서 모두 돕니다.

`nmts rollback`은 파일 목록의 이전 버전을 현재 버전으로 되돌립니다. 현재 목록이 열리지 않을
때를 위한 것입니다. 새 버전이 더한 파일은 그 뒤 목록에서 빠지지만 바이트는 그대로 저장돼 있고,
`nmts rebuild`가 목록에 없는 파일을 찾습니다. `nmts unlock rollback`으로 열기 전에는 잠겨 있고 매번 `--yes`가 필요합니다.

### 저장이 사라졌을 때

`nmts losses`는 크레딧으로 산 저장 객체 가운데 날마다 도는 확인이 체인에서 찾지 못한 것을 적습니다: 객체 id와 확인이 처음 찾지 못한 날. 파일 이름은 없습니다: 서버가 둘을 짝짓지 못하고 NMTS는 파일 안을 볼 수 없습니다. `nmts losses --recheck <id>`는 지금 체인에 다시 묻습니다. `nmts losses --dismiss <id>`는 읽으신 뒤 줄을 내립니다. 한 번 묻습니다(medium 등급. auto 모드에서는 에이전트의 판단). 사고는 아무도 가리키지 않는 기록에 남고 같은 결과가 공지 게시판에 날짜별로 게시됩니다.

### 사람이 지나야 하는 확인

API 키는 서버가 답하게 할 뿐, 사람이 있다는 것을 대신하지 못합니다. 최근에 아무도 확인하지
않았으면 계정은 더 좁은 한도 안에서 돌고 몇 가지 요청은 거절됩니다.

```sh
nmts verify --status   # 확인이 살아 있는지, 언제까지인지
nmts verify            # 계정 주인이 nmts.me에 칠 짧은 코드를 찍고 기다립니다
```

도구도 에이전트도 이 확인을 대신 지날 수 없습니다. 며칠이 아니라 확인이 **끝나는 시각**을 찍는
이유는, 그 창이 서버 자신의 주 단위 경계에서 닫히기 때문입니다.

## 지갑 로그인

계정을 Sui 지갑으로도 엽니다. 계정에는 NMTS 키가 그대로 있고 지갑 로그인은 그 키의 사본을 NMTS
서버에 둡니다. 사본은 정해진 문장에 대한 그 지갑의 서명으로만 열리도록 잠겨 있습니다. NMTS는 사본을
열지 못하고 어느 지갑의 것인지도 알지 못합니다.

```sh
nmts create --wallet --sui-key-file ~/.sui/agent.key   # 새 계정을 만들고 이 지갑을 붙입니다
nmts login  --wallet --sui-key-file ~/.sui/agent.key   # 로그인합니다. 아무것도 입력하지 않습니다
nmts openers                                           # 이 계정을 여는 지갑 목록
nmts openers add --sui-key-file ~/.sui/other.key       # 지갑을 하나 더 붙입니다
nmts openers remove <locator>                          # 지갑 하나를 뗍니다
```

- 키 파일에는 `suiprivkey1…` 한 줄이 들어 있습니다. 지갑의 키는 옵션 값으로 받지 않고 화면에 찍지
  않습니다.
- `--account <n>`(기본 1)은 그 지갑의 몇 번째 계정인지를, `--app <이름>`은 한 제품에서만 쓰는 키를
  고릅니다. 둘 다 서명하는 문장 안에 있어서 값이 다르면 서명도 계정도 다릅니다.
- 지갑을 붙일 때 서명을 두 번 받아 두 서명의 바이트가 같아야 붙입니다. 같은 문장에 매번 다르게
  서명하는 지갑(zkLogin 계정, 다중 서명 계정, 패스키 계정)은 각각의 코드로 거절합니다.
- 붙인 지갑을 가진 사람은 떼기 전까지 이 계정의 모든 파일을 엽니다. 떼면 그때부터 열지 못합니다.
  다만 전에 계정을 연 적이 있는 지갑은 NMTS 키를 알고 있을 수 있습니다.
- NMTS 키는 보관하십시오. 지갑을 잃거나 지갑의 서명 방식이 바뀌어도 그 키로 계정이 열립니다.

긴 설명은 `nmts help openers`에 있습니다.

## 멈춰 서서 묻는 것

행위마다 등급이 있습니다. **none**(목록, 받기, 폴더, 표시)은 묻지 않습니다. **low**(휴지통, 설정, 문의)와
**medium**(업로드, 공개 코드 게시, 새 키)은 실행마다 한 번 묻습니다: 터미널에서 y/N, 또는 `--yes`. **high**
(지갑 서명, 다른 계정에 파일 주기, NMTS 키 노출, 잠그지 않은 저장)는 이 기계에서 `nmts unlock <열쇠>`로 한 번 열기
전에는 잠겨 있고 연 뒤에도 실행마다 묻습니다. **ultra-high**(계정 삭제)는 문장을 입력합니다. `nmts unlock`이
키 목록을 보여 주고 각 키는 묻기 전에 무엇을 여는지, 무엇이 잘못될 수 있는지, 무엇을 덮지 않는지를
찍습니다. `nmts help <명령>`이 어느 명령이든 그 문서를 등급과 함께 찍습니다.

## 컨테이너

Docker와 Podman에서 rootless로 그대로 돕니다. 공개된 이미지는 없고 이 저장소에 `Dockerfile`이
있으며 두 컨테이너 도구가 푸시마다 그것을 굽고 돌립니다.

```sh
docker build -t nmts .        # 또는: podman build -t nmts .
docker run --rm nmts --version
```

이미지는 보통 사용자로 돌고 스스로 만드는 `/config`에 쓰므로 거기에 볼륨을 붙이면 됩니다. 자격은
파일로 주고 컨테이너 안에서는 절대 환경 변수로 주지 마십시오.

```sh
printf '%s' "$CODE" > /tmp/nmts-code && chmod 600 /tmp/nmts-code
printf '%s' "$KEY"  > /tmp/nmts-key  && chmod 600 /tmp/nmts-key
docker run --rm \
  -v /tmp/nmts-code:/run/secrets/nmts:ro \
  -v /tmp/nmts-key:/run/secrets/api-key:ro \
  -e NMTS_ACCOUNT_CODE_FILE=/run/secrets/nmts \
  -e NMTS_API_KEY_FILE=/run/secrets/api-key \
  nmts ls
```

이름은 댔는데 없는 자격 파일은 어떤 요청보다 먼저 멈춥니다(종료 코드 3).

rootless Podman에서는 `examples/podman.sh`가 같은 일을 Podman 시크릿으로 합니다. 키는 컨테이너 안에
`/run/secrets/nmts-key` 파일로 들어가고 `podman inspect`에는 그 경로만 보입니다. `NMTS_ACCOUNT_CODE`와
`NMTS_ACCOUNT_CODE_FILE`이 둘 다 있으면 `NMTS_ACCOUNT_CODE`가 이기므로 컨테이너 안에서는 그것을 비워 두십시오.

잠금 상태와 모드는 설정 디렉터리에 있고 지워진 컨테이너는 그것을 함께 가져갑니다. 새 컨테이너는 목록과
다운로드는 그냥 되고 업로드는 물으므로 스크립트는 `--yes`를 넘기며 잠긴 것(지갑, 공유)은 사람이 한 번 연
설정 디렉터리를 컨테이너 밖에 두어야 합니다(`-v nmts-config:/config`). 직접 만든 이미지에서는
`NMTS_CONFIG_DIR`이 이 도구가 쓰는 모든 것을 고른 디렉터리로 옮기고 `nmts env`가 어디에
놓였는지와 살아남는지를 말합니다.

## S3 도구에 드라이브 내주기

`nmts s3`는 이 기계에서 S3 프로토콜을 말하는 서버를 띄웁니다. rclone, AWS CLI, S3를 아는 어떤
백업 프로그램이든 이 계정의 파일을 목록으로 보고 다운로드할 수 있습니다.

```
$ nmts s3
  This account's drive is being served at http://127.0.0.1:9000, to this machine only.
  endpoint        http://127.0.0.1:9000
  bucket          drive
  access key id   NMTS…
  secret key      …
```

- 버킷은 `drive` 하나. 키는 앞 슬래시를 뺀 파일 경로입니다. 폴더는 빈 것까지 common prefix로
  돌아오고 구분자 없는 목록에서는 0바이트 `folder/` 표시로도 돌아옵니다. 바이트 없이 `folder/`를
  `PUT`하면 그 폴더가 생깁니다. 빈 파일도 다른 파일처럼 저장됩니다.
- 자격은 명령이 시작될 때 만들어지고 어디에도 저장되지 않으며 명령과 함께 죽습니다.
- 127.0.0.1에만 귀를 기울이고 바꾸는 옵션은 없습니다.
- 시작할 때 한 번 묻습니다(이것을 거친 업로드는 크레딧을 씁니다). 스크립트는 `--yes`로 답합니다. 삭제는
  파일을 휴지통에 넣습니다.
- 이미 **같은** 파일을 가진 키에는 `200`으로 답하고 아무것도 보내지 않습니다. 이름이 아니라 내용을
  비교하므로 밤마다 도는 백업은 바뀐 파일 값만 냅니다. **다른** 파일을 가진 키는 `409`로
  거절합니다. 이 드라이브는 파일을 바꿔치기하지 않기 때문입니다.
- 큰 파일은 조각으로 올라오고 클라이언트가 서명한 해시와 조각마다 대조합니다. 모든 조각이 들어오기
  전에는 아무것도 저장되지 않습니다.
- 수정 시각은 옮겨지지 않고 다른 기기에서 올린 파일은 보이기까지 5초가 걸릴 수 있습니다.

rclone이라면:

```
$ rclone config create drive s3 provider=Other region=us-east-1 \
    endpoint=http://127.0.0.1:9000 \
    access_key_id=<위에 찍힌 id> secret_access_key=<위에 찍힌 secret>
$ rclone lsf -R drive:drive
$ rclone copy drive:drive ./somewhere
$ rclone copy --size-only ./somewhere drive:drive
```

## MCP를 말하는 에이전트에게

`nmts mcp`는 stdin과 stdout 위의 로컬 MCP 서버입니다. 먼저 로그인하십시오(`nmts login`). CLI로
NMTS 키를 받지 않고 묻지도 않으므로 잠가 둔 NMTS 키에 `NMTS_PASSPHRASE`가 없으면 시작하자마자 종료
코드 3으로 끝납니다.

```
$ claude   mcp add nmts -- nmts mcp --out /where/files/should/land
$ codex    mcp add nmts -- nmts mcp --out /where/files/should/land
$ opencode mcp add nmts -- nmts mcp --out /where/files/should/land
```

Hermes와 OpenClaw는 인자를 하나씩 넘깁니다(Hermes는 `--args`, OpenClaw는 `--arg` 반복). 각자의
`mcp add --help`가 모양을 찍습니다. 다른 클라이언트도 명령 `nmts`와 인자 `mcp --out <directory>`를
받으면 됩니다. 예를 들어 opencode의 설정 파일이라면:

```json
{ "mcp": { "nmts": { "type": "local", "command": ["nmts", "mcp", "--out", "/where/files/should/land"] } } }
```

도구 서른일곱 개를 내줍니다. 계정 읽기(`nmts_whoami`, `nmts_list`, `nmts_usage`, `nmts_expiring`,
`nmts_balance`, `nmts_shares`, `nmts_shares_sent`), 지갑 읽기(`nmts_wallet_activity`,
`nmts_wallet_storage`), 로그인된 기기(`nmts_devices`), 확인이 찾지 못한 저장(`nmts_losses`,
`nmts_loss_recheck`), 받기(`nmts_get`, `nmts_pull`, `nmts_receive`), 올리기(`nmts_put`,
`nmts_push`, `nmts_padding`, `nmts_deposit`), 정리(`nmts_mkdir`, `nmts_move`, `nmts_rename`, `nmts_mark`,
`nmts_label_rename`, `nmts_unlabel_all`, `nmts_trash`, `nmts_restore`),
공유(`nmts_public_code`, `nmts_share`, `nmts_unshare`),
개발자에게 쓰기(`nmts_support_send`, `nmts_support_list`, `nmts_support_show`, `nmts_support_reply`), 그리고 이 서비스가 게시하는 문서(`nmts_notices`, `nmts_notice`, `nmts_terms`,
`nmts_privacy`).

자격과 동의, 사람이 지나야 하는 확인, 영구 삭제, 잃은 파일 목록 다시 짓기와 이전 목록 되돌리기,
복구 파일 쓰기는 일부러 내주지 않습니다. 터미널 앞의 사람이 직접 하는 일입니다. 내주는 어떤 도구도 지정한 디렉터리 밖에는 쓰지
못하고 잘못된 인자는 짐작하지 않고 거절합니다. MCP SDK 없이 직접 구현해 의존성이 없습니다.

## 에이전트가 스스로 판단하게 두기

기본으로 이 도구는 가장 낮은 등급 위의 모든 행위 앞에서 사람에게 묻고 이 도구를 모는 에이전트는 대신
답하지 말라는 지시를 받습니다. 모드는 넷이고 사람만 터미널에서 바꿉니다:

```
$ nmts mode                        # 지금 무엇이 켜져 있는가
$ nmts mode explain auto-high      # 그 모드가 무엇을 하고, 무엇을 걸고, 무엇을 얻는지
$ nmts mode auto-low               # low는 묻지 않고 실행, medium은 에이전트의 판단
$ nmts mode auto-high              # 같되, 에이전트에게 더 앞서 생각하라고 한 것
$ nmts mode skip-permissions       # 아무것도 묻지 않고 아무것도 잠그지 않음. 문장을 입력해 켭니다
$ nmts mode default                # 다시 묻습니다
```

high 행위는 skip-permissions 말고는 어느 모드에서도 잠겨 있고 연 뒤에도 실행마다 묻습니다. 계정 삭제는
auto 모드 둘에서 거절됩니다. 모드가 켜져 있는 동안 모든 명령이 stderr에 그렇다고 말합니다. 에이전트는
설명과 함께 모드를 추천할 수는 있지만 바꿀 수는 없습니다.

## 네트워크와 재시도

`--network mainnet` 또는 `--network testnet`, 또는 `NMTS_NETWORK`. 실서버에서는 이미 알고
있고 다른 서버에서는 필수입니다. 틀린 네트워크는 「틀린 네트워크」가 아니라 「없음」이라고 답하기
때문입니다.

거절되거나 끊기거나 아예 맺어지지 않은 연결은 점점 길어지는 대기와 함께 20초쯤 다시 시도하고,
대기는 알립니다. 서버의 거절, 30초를 다 쓴 요청, 멱등성 키가 없는 쓰기는 다시 시도하지 않습니다.
값을 치르는 두 호출은 그 키를 실어 다시 보내도 안전하고 그 밖에 쓰는 것은 그렇지 않습니다.

## 뭔가 잘못됐다면

도구에서 바로 보내십시오: `nmts support send --category bug --message "…" --attach-log`. NMTS를
만드는 한 사람에게 앱의 문의함과 같은 곳으로 닿고 답장은 같은 스레드로 옵니다(`nmts support list`,
그다음 `nmts support show <코드>`). 보내기 전에 무엇이 갈지 그대로 보여 주고 NMTS 키, API 키,
암호 구절, 파일 내용은 이 기계에서 먼저 지우며 `--omit <글자>`로 무엇이든 더 지울 수 있습니다.
영어를 권하지만 한국어도 읽습니다.

도구 자체가 돌지 않으면 **nmts@nmts.me**로, 무엇을 돌렸고 무엇이 찍혔는지 적어 보내십시오.

공개된 곳에서 묻고 싶으면, 실패한 명령 끝에 나오는 NMTS 디스코드 링크로 오십시오. 개발자가 영어와
한국어로 답합니다: https://discord.gg/HtrUwhb2Mz

## 이 위에 만드셨습니까?

이 코드 위에 서비스, 포크, 다른 언어로의 이식, 더 가벼운 클라이언트 같은 것을 만드셨다면
저희에게 갚을 것은 없습니다. Apache-2.0은 고지 외에 아무것도 요구하지 않습니다. 그래도 알고
싶습니다. **nmts@nmts.me**로 쓰시거나, 공개돼도 괜찮다면 여기 이슈를 여십시오. 목록에 싣고
싶으시면 그렇게 말씀해 주십시오. [SHOWCASE.ko.md](SHOWCASE.ko.md)에 프로젝트마다 링크와 열 줄까지의
소개를 만든 분이 쓴 대로 싣습니다(영어 목록은 [SHOWCASE.md](SHOWCASE.md)). 목록에 실리는 것은 보증이 아니며 저희는
이유를 밝히지 않고 싣지 않거나 내릴 수 있습니다.

## 라이선스

Apache-2.0입니다. 전문은 [LICENSE](LICENSE)에 있습니다. 상업적 이용을 허용합니다: 이 도구로 만든 제품을
팔아도 됩니다. 2026-08-30에 AGPL-3.0-only에서 옮겨 왔고 그 전에 AGPL로 받은 사본은 그대로 AGPL입니다.

다른 조건이 필요하면 **nmts@nmts.me**로 이유를
적어 보내십시오([LICENSING.md](LICENSING.md)). 코드는 환영합니다.
[CONTRIBUTING.ko.md](CONTRIBUTING.ko.md)가 어떻게 여기 닿는지 말하고 [기여자 동의서](CLA.ko.md)는
기여하는 사람이 보낸 코드에 대해 needmoretruth에게 주는 라이선스입니다.

Copyright © 2026 needmoretruth.
