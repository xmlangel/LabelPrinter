// 사용자에게 그대로 보여 주는 오류. code 는 프로그램이 구분할 때 쓴다.
export class LabelError extends Error {
  constructor(code, message) { super(message); this.name = 'LabelError'; this.code = code }
}
const M = {
  notConnected: '프린터를 찾지 못했습니다. 전원과 USB 케이블을 확인하세요.',
  editorLite: '프린터가 Editor Lite 모드입니다. 불이 꺼질 때까지 Editor Lite 버튼을 누르세요.',
  busy: '다른 프로그램이 프린터를 쓰고 있습니다. 잠시 뒤 다시 시도하세요.',
  noReply: '프린터가 응답하지 않습니다. 전원을 껐다 켜 보세요.',
  unconfirmed: '라벨을 보냈지만 인쇄 완료를 확인하지 못했습니다. 다시 인쇄하기 전에 라벨이 나왔는지 확인하세요.',
  empty: '라벨 내용이 비어 있습니다.',
  badReply: '프린터 응답을 해석하지 못했습니다.'
}
export const fail = (code, message = M[code]) => new LabelError(code, message)
