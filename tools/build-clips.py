#!/usr/bin/env python3
"""앱에 넣는 오픈소스 클립아트(assets/clips)를 만든다. fonttools 가 필요하다: pip install fonttools

그림은 모두 글꼴로 되어 있어 글꼴 파일은 원본 그대로 두고, 분류와 한글 이름을 담은 목록만 새로 만든다.
"""
import io, json, re, tarfile, urllib.request
from pathlib import Path
from fontTools.ttLib import TTFont

OUT = Path(__file__).resolve().parent.parent / 'assets/clips'
FONTS = 'https://raw.githubusercontent.com/google/fonts/8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5/ofl/notoemoji/'
CLDR = 'https://raw.githubusercontent.com/unicode-org/cldr-json/48.0.0/'
EMOJI = 'https://unicode.org/Public/17.0.0/emoji/emoji-test.txt'
MDI = '7.4.47'

# 유니코드의 그림 문자 묶음 → 분류
SUBGROUPS = {
    '이모지': 'face-smiling face-affection face-tongue face-hand face-neutral-skeptical face-sleepy face-unwell face-hat face-glasses face-concerned face-negative face-costume cat-face monkey-face heart emotion',
    '사람': 'hand-fingers-open hand-fingers-partial hand-single-finger hand-fingers-closed hands hand-prop body-parts person person-gesture person-role person-fantasy person-activity person-resting family person-symbol',
    '동물': 'animal-mammal animal-bird animal-amphibian animal-reptile animal-marine', '곤충': 'animal-bug', '꽃': 'plant-flower', '정원': 'plant-other',
    '식품/음료': 'food-fruit food-vegetable food-prepared food-asian food-marine food-sweet drink', '주방': 'dishware',
    '장소·건물': 'place-map place-geographic place-building place-religious place-other hotel', '교통': 'transport-ground transport-water transport-air',
    '시간': 'time', '날씨': 'sky & weather', '이벤트/특별 행사': 'event award-medal', '스포츠': 'sport person-sport', '취미': 'game arts & crafts',
    '옷': 'clothing', '음악': 'sound music musical-instrument', '전자 제품': 'phone computer light & video', '오피스': 'book-paper money mail writing office',
    '도구': 'lock tool', '실험실': 'science', '보건 의료': 'medical', '홈': 'household other-object', '표지판': 'transport-sign warning', '화살표': 'arrow',
    '점성학': 'religion zodiac', '기호': 'av-symbol gender math punctuation currency other-symbol alphanum flag', '모양': 'geometric',
}
# Material Design Icons 의 분류. 화면 단추용이거나 상표인 분류(None)는 뺀다
TAGS = {
    'Home Automation': '홈', 'Date / Time': '시간', 'Account / User': '사람', 'Food / Drink': '식품/음료', 'Gaming / RPG': '취미', 'Banking': '오피스',
    'Cellphone / Phone': '전자 제품', 'Math': '기호', 'Sport': '스포츠', 'Automotive': '교통', 'Video / Movie': '전자 제품', 'Weather': '날씨', 'Alert / Error': '표지판',
    'Lock': '도구', 'Shape': '모양', 'Transportation + Road': '교통', 'Battery': '전자 제품', 'Photography': '전자 제품', 'Navigation': '화살표', 'Audio': '음악',
    'Science': '실험실', 'Transportation + Other': '교통', 'Places': '장소·건물', 'Medical / Hospital': '보건 의료', 'People / Family': '사람', 'Nature': '정원', 'Printer': '오피스',
    'Music': '음악', 'Animal': '동물', 'Device / Tech': '전자 제품', 'Hardware / Tools': '도구', 'Shopping': '오피스', 'Transportation + Flying': '교통', 'Currency': '기호',
    'Emoji': '이모지', 'Holiday': '이벤트/특별 행사', 'Agriculture': '정원', 'Drawing / Art': '취미', 'Clothing': '옷', 'Religion': '점성학', 'Transportation + Water': '교통',
    'Health / Beauty': '보건 의료', 'Arrow': '화살표', 'Alpha / Numeric': '기호', 'Color': '취미',
}
# 기본 그림이 따로 있는 변형. 화면 단추에서만 뜻이 있어 뺀다
VARIANT = re.compile(r'-(outline|off|plus|minus|remove|check|alert|cog|edit|search|clock|star|heart|multiple|sync|refresh|settings|question|cancel|pause|play|stop|lock|key|eye|network|wireless|arrow-\w+|box|marker|account|badge|information|import|export|download|upload|variant|bluetooth|charging|low|medium|high|full|empty|\d+)(-outline|-variant)?$')
WORDS = {k: v for line in '''
account 사람 계정|human 사람|baby 아기|child 어린이|man 남자|woman 여자|male 남자|female 여자|hand 손|head 머리|foot 발|eye 눈|ear 귀|tooth 치아 이|bone 뼈|heart 하트 심장|brain 뇌
dog 개 강아지|cat 고양이|bird 새|fish 물고기|cow 소|pig 돼지|horse 말|rabbit 토끼|sheep 양|duck 오리|elephant 코끼리|snake 뱀|turtle 거북이|bee 벌 꿀벌|butterfly 나비|bug 벌레|spider 거미|paw 발바닥|owl 부엉이|penguin 펭귄|dolphin 돌고래|bat 박쥐|donkey 당나귀|kangaroo 캥거루|unicorn 유니콘
flower 꽃|tree 나무|leaf 잎|grass 풀 잔디|cactus 선인장|sprout 새싹|seed 씨앗|forest 숲|mushroom 버섯|clover 클로버|pine 소나무|palm 야자수|watering 물뿌리개|shovel 삽|rake 갈퀴|barn 헛간|tractor 트랙터|corn 옥수수
food 음식|apple 사과|cherry 체리|grapes 포도|pineapple 파인애플|watermelon 수박|citrus 귤 레몬|carrot 당근|chili 고추|egg 달걀 계란|bread 빵|baguette 바게트|cake 케이크|cupcake 컵케이크|cookie 쿠키 과자|candy 사탕|ice 얼음|cream 크림|pizza 피자|hamburger 햄버거|noodles 국수 라면|rice 쌀 밥|pasta 파스타|cheese 치즈|sausage 소시지|bacon 베이컨|meat 고기|steak 스테이크|popcorn 팝콘|pretzel 프레첼|taco 타코|sushi 초밥|shaker 소금 양념|soy 간장|peanut 땅콩|coffee 커피|tea 차|cup 컵|beer 맥주|wine 와인|glass 잔 유리|bottle 병|water 물|kettle 주전자|teapot 찻주전자|teddy 곰인형
pot 냄비|pan 프라이팬|knife 칼|fork 포크|spoon 숟가락|silverware 수저 식기|bowl 그릇|plate 접시|chef 요리사|grill 그릴|stove 가스레인지|toaster 토스터|blender 믹서기|microwave 전자레인지|fridge 냉장고|dishwasher 식기세척기|oven 오븐|countertop 조리대|barley 보리
home 집|house 집|bed 침대|sofa 소파|chair 의자|seat 의자 좌석|table 탁자|desk 책상|lamp 전등 램프|lightbulb 전구|ceiling 천장|floor 바닥|door 문|window 창문|curtains 커튼|blinds 블라인드|shower 샤워|bathtub 욕조|toilet 변기 화장실|faucet 수도꼭지|vacuum 청소기|broom 빗자루|bucket 양동이|washing 세탁|machine 기계|tumble 건조|dryer 건조기|iron 다리미|fan 선풍기|air 공기|conditioner 에어컨|heating 난방|radiator 라디에이터|fireplace 벽난로|thermometer 온도계|thermostat 온도조절기|trash 쓰레기통|delete 휴지통 쓰레기|recycle 재활용 분리수거|spray 스프레이|soap 비누|mirror 거울|wardrobe 옷장|dresser 서랍장|bookshelf 책장|stairs 계단|elevator 엘리베이터|garage 차고|gate 대문|fence 울타리|pool 수영장|key 열쇠|lock 자물쇠 잠금|doorbell 초인종|smoke 연기|fire 불|hydrant 소화전|extinguisher 소화기|plug 플러그 전원|socket 콘센트|outlet 콘센트|switch 스위치|gas 가스|pipe 배관 파이프|cylinder 통
tools 공구 도구|wrench 렌치|hammer 망치|screwdriver 드라이버|saw 톱|axe 도끼|nail 못|screw 나사|ladder 사다리|toolbox 공구함|tape 테이프|measure 줄자|ruler 자|scissors 가위|cutting 자르기|box 상자|package 택배 상자|pencil 연필|pen 펜|brush 붓|paint 페인트|palette 팔레트|eraser 지우개|paperclip 클립|pin 핀|clipboard 클립보드|notebook 공책 노트|note 메모|book 책|calendar 달력|calculator 계산기|printer 프린터|stapler 스테이플러|stamper 도장|folder 폴더|file 파일|email 이메일|mailbox 우편함|briefcase 서류가방|bag 가방|purse 지갑|wallet 지갑|cash 현금 돈|credit 신용|card 카드|bank 은행|gift 선물|cart 장바구니 카트|basket 바구니|store 가게|storefront 가게|tag 태그 꼬리표|label 라벨|barcode 바코드|qrcode QR|school 학교|certificate 인증서|trophy 트로피|medal 메달|newspaper 신문|presentation 발표
phone 전화|cellphone 휴대폰 핸드폰|laptop 노트북|monitor 모니터|keyboard 키보드|mouse 마우스|headphones 헤드폰|headset 헤드셋|speaker 스피커|microphone 마이크|television 텔레비전 TV|radio 라디오|camera 카메라|video 비디오|battery 배터리|usb USB|cable 케이블|router 공유기|wifi 와이파이|bluetooth 블루투스|server 서버|disc 디스크|memory 메모리|remote 리모컨|watch 시계|alarm 알람|clock 시계|timer 타이머|robot 로봇|gamepad 게임기|power 전원|lightning 번개 전기|flash 번개|solar 태양광|antenna 안테나|satellite 위성|chip 칩
car 자동차|truck 트럭|bus 버스|taxi 택시|train 기차|subway 지하철|tram 트램|bicycle 자전거|bike 자전거|motorbike 오토바이|scooter 스쿠터|airplane 비행기|helicopter 헬리콥터|rocket 로켓|ship 배|boat 배|ferry 여객선|anchor 닻|tire 타이어|engine 엔진|parking 주차|traffic 교통|road 도로|highway 고속도로|ev 전기차|station 역|fuel 연료|oil 기름|van 승합차|ambulance 구급차|forklift 지게차|crane 크레인|excavator 굴착기|bulldozer 불도저|walk 걷기|run 달리기|wheelchair 휠체어|stroller 유모차
hospital 병원|medical 의료|pill 약|medication 약|needle 주사|stethoscope 청진기|bandage 반창고|doctor 의사|virus 바이러스|mask 마스크|flask 플라스크|beaker 비커|microscope 현미경|telescope 망원경|atom 원자|dna DNA|radioactive 방사능|biohazard 생물학위험|magnet 자석|scale 저울|weight 무게
city 도시|building 건물|office 사무실|factory 공장|warehouse 창고|church 교회|castle 성|bridge 다리|lighthouse 등대|tent 텐트|campfire 모닥불|island 섬|beach 해변|earth 지구|map 지도|compass 나침반|flag 깃발|theater 극장|library 도서관|pier 부두|bench 벤치|bell 종
sun 해 태양|sunny 맑음|moon 달|star 별|cloud 구름|rain 비|rainy 비|snow 눈|snowflake 눈 눈송이|snowman 눈사람|wind 바람|umbrella 우산|tornado 토네이도|hurricane 태풍|fog 안개|waves 파도|volcano 화산|weather 날씨
tshirt 티셔츠|shirt 셔츠|shoe 신발|hat 모자|glasses 안경|sunglasses 선글라스|tie 넥타이|hanger 옷걸이|necklace 목걸이|ring 반지|diamond 다이아몬드 보석|lipstick 립스틱|crown 왕관|lotion 로션|comb 빗|perfume 향수
music 음악|guitar 기타|piano 피아노|violin 바이올린|trumpet 트럼펫|drum 드럼|saxophone 색소폰|bugle 나팔|soccer 축구|football 축구 미식축구|baseball 야구|basketball 농구|volleyball 배구|tennis 테니스|golf 골프|bowling 볼링|badminton 배드민턴|hockey 하키|swim 수영|ski 스키|skate 스케이트|yoga 요가|dumbbell 아령|karate 태권도|chess 체스|dice 주사위|cards 카드|puzzle 퍼즐|toy 장난감|brick 벽돌 블록|balloon 풍선|party 파티|firework 불꽃놀이|christmas 크리스마스|halloween 할로윈|pumpkin 호박|ghost 유령|skull 해골|candle 양초 촛불|ticket 표 티켓|movie 영화|emoticon 표정 얼굴|happy 행복 웃음|sad 슬픔|angry 화남|cool 멋짐|sword 검|shield 방패|bomb 폭탄
arrow 화살표|chevron 꺾쇠|left 왼쪽|right 오른쪽|up 위|down 아래|circle 원 동그라미|square 네모 사각형|triangle 삼각형|hexagon 육각형|pentagon 오각형|octagon 팔각형|rhombus 마름모|check 체크 확인|close 닫기 엑스|cancel 금지 취소|alert 주의 경고|information 정보 안내|help 도움말 물음표|question 물음표|exclamation 느낌표|plus 더하기|minus 빼기|equal 같음|percent 퍼센트|sign 표지판|stop 정지|exit 출구 비상구|cctv CCTV 감시카메라|security 보안|smoking 흡연|fragile 취급주의|thumb 엄지|wash 씻기|zodiac 별자리|cross 십자가|currency 화폐 돈|sale 할인|numeric 숫자|alpha 알파벳'''.replace('\n', '|').split('|') if line for k, v in [line.split(' ', 1)]}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'build-clips'}), timeout=60) as r:
        return r.read()


def emoji():
    font = get(FONTS + 'NotoEmoji%5Bwght%5D.ttf')
    (OUT / 'NotoEmoji.ttf').write_bytes(font)
    (OUT / 'NotoEmoji-OFL.txt').write_bytes(get(FONTS + 'OFL.txt'))
    has = TTFont(io.BytesIO(font)).getBestCmap()
    words = {}
    for kind in ('annotations', 'annotationsDerived'):
        data = json.loads(get(f'{CLDR}cldr-json/cldr-{"annotations" if kind == "annotations" else "annotations-derived"}-full/{kind}/ko/annotations.json'))
        words |= data[kind]['annotations']
    (OUT / 'CLDR-LICENSE.txt').write_bytes(get(CLDR + 'LICENSE'))
    title_of = {}
    for title, names in SUBGROUPS.items():
        for n in re.findall(r'sky & weather|light & video|arts & crafts|\S+', names):
            title_of[n] = title
    title, seen = None, set()
    for line in get(EMOJI).decode().splitlines():
        if m := re.match(r'# subgroup: (.*)', line):
            title = title_of.get(m[1])
        m = re.match(r'([0-9A-F ]+?)\s*; (?:fully-qualified|unqualified)', line)
        codes = [c for c in map(lambda h: int(h, 16), m[1].split()) if c != 0xFE0F] if m else []
        if not title or len(codes) != 1 or codes[0] in seen or codes[0] not in has:
            continue
        seen.add(codes[0])
        w = words.get(chr(codes[0]), {})
        if w.get('tts'):
            yield title, {'font': 'Label Noto Emoji', 'code': codes[0], 'name': w['tts'][0], 'words': ' '.join(w.get('default', []))}


def material():
    def package(name):
        return tarfile.open(fileobj=io.BytesIO(get(f'https://registry.npmjs.org/@mdi/{name}/-/{name}-{MDI}.tgz')))
    font = package('font')
    (OUT / 'materialdesignicons.woff2').write_bytes(font.extractfile('package/fonts/materialdesignicons-webfont.woff2').read())
    (OUT / 'materialdesignicons-LICENSE.txt').write_bytes(get(f'https://raw.githubusercontent.com/Templarian/MaterialDesign-SVG/v{MDI}/LICENSE'))
    (OUT / 'Apache-2.0.txt').write_bytes(get('https://www.apache.org/licenses/LICENSE-2.0.txt'))
    icons = [i for i in json.loads(package('svg').extractfile('package/meta.json').read()) if not i.get('deprecated')]
    names = {i['name'] for i in icons}

    def is_variant(name):
        while m := VARIANT.search(name):
            name = name[:m.start()]
            if name in names:
                return True
        return False
    for i in sorted(icons, key=lambda i: i['name']):
        tags = i['tags']
        title = next((TAGS[t] for t in tags if t in TAGS), None if tags else '기타')
        if not title or 'Brand / Logo' in tags or is_variant(i['name']):
            continue
        ko = dict.fromkeys(w for n in [i['name'], *i['aliases']] for part in n.split('-') for w in WORDS.get(part, '').split())
        if not tags and not ko:
            continue # 분류가 없는 것은 대부분 화면 단추나 상표라, 뜻을 아는 것만 넣는다
        yield title, {'font': 'Label Material Icons', 'code': int(i['codepoint'], 16), 'name': i['name'], 'words': ' '.join([*ko, *i['aliases']])}


OUT.mkdir(parents=True, exist_ok=True)
groups = {}
for title, clip in [*emoji(), *material()]:
    groups.setdefault(title, []).append(clip)
rows = ',\n'.join(json.dumps({'title': t, 'clips': c}, ensure_ascii=False, separators=(',', ':')) for t, c in groups.items())
(OUT / 'clips.json').write_text(f'[\n{rows}\n]\n', encoding='utf-8')
print(sum(map(len, groups.values())), {t: len(c) for t, c in groups.items()})
