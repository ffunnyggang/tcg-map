// Shared by the two trade entrances. Only a successful, server-validated
// join can claim an initial FUNY PIN profile nickname.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const name = $('entry-nickname'), group = $('entry-nickname-fields');
  const code = $('code'), submit = $('invite-submit');
  const nextLabel = $('entry-next');
  const requireChosenName = group.hasAttribute('data-require-chosen-name');
  let nickname = '', account = '';
  // Mirrors the 4-digit / 6-digit account suffixes used by handle_new_user_profile.
  // Do not hide other members' chosen names just because they start with FUNY회원.
  function isAssigned(value) {
    if (!requireChosenName || !account) return false;
    const id = account.replaceAll('-', '').toUpperCase();
    return value === 'FUNY회원'+id.slice(-4) || value === 'FUNY회원'+id.slice(-6);
  }
  function profile(value) {
    nickname = typeof value === 'string' ? value.trim() : '';
    if (isAssigned(nickname)) nickname = '';
    const display = $('profile-name');
    display.textContent = nickname || (account ? (nextLabel ? '닉네임 설정 필요' : '미설정') : '수집가');
    if (nextLabel) {
      display.classList.toggle('pending', !!account && !nickname);
      nextLabel.textContent = nickname ? '입장코드 입력하기' : '닉네임과 입장코드 입력';
    }
  }
  function prepare() {
    const required = !nickname;
    group.hidden = !required;
    name.disabled = !required;
    name.required = required;
    name.autofocus = required;
    code.autofocus = !required;
    $('invite-title').textContent = required ? (nextLabel ? '닉네임과 입장코드' : '라운지 입장') : '입장코드 입력';
    $('invite-help').hidden = required;
    $('invite-close').setAttribute('aria-label','입장 창 닫기');
    submit.textContent = required ? (nextLabel ? '닉네임 저장하고 입장하기' : '닉네임 저장하고 입장') : '입장하기';
    return required ? name : code;
  }
  function invalid(message) {
    name.setAttribute('aria-invalid','true');
    $('invite-status').textContent = message;
    $('invite-status').classList.add('error');
    name.focus();
  }
  function fields() {
    if (nickname) return {};
    const value = name.value.trim();
    if (!/^[가-힣A-Za-z0-9]{2,12}$/.test(value)) {
      invalid(value ? '한글, 영문, 숫자로 2~12자를 입력해 주세요.' : '입장하려면 닉네임을 입력해 주세요.');
      return null;
    }
    if (requireChosenName && /^FUNY회원[0-9A-F]{4}([0-9A-F]{2})?$/i.test(value)) {
      invalid('자동 생성된 이름 대신 사용할 닉네임을 입력해 주세요.');
      return null;
    }
    return {initial_nickname:value,nickname_for:account};
  }
  function onError(token) {
    if (!/nickname_(required|invalid|taken|change_cooldown)/i.test(token)) return false;
    profile('');prepare();
    invalid(/taken/i.test(token) ? '이미 사용 중인 닉네임이에요. 다른 이름을 입력해 주세요.' :
      /change_cooldown/i.test(token) ? '닉네임 변경 후 30일이 지나야 다시 설정할 수 있어요.' :
      /invalid/i.test(token) ? '한글, 영문, 숫자로 2~12자를 입력해 주세요.' : '입장하려면 닉네임을 설정해 주세요.');
    return true;
  }
  name.addEventListener('input',()=>{
    if (name.hasAttribute('aria-invalid')) {
      name.removeAttribute('aria-invalid');
      $('invite-status').textContent='';
      $('invite-status').classList.remove('error');
    }
  });
  window.FUNY_TRADE_NICKNAME = {
    setAccount(id) {account=id||'';profile('');},
    profile, prepare, fields, onError,
    get ready(){return !!nickname;},
    busy(value){name.readOnly=value;},
    clear(){name.value='';name.removeAttribute('aria-invalid');}
  };
})();
