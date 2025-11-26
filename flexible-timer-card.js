// 🔧 ОСНОВЕН ФАЙЛ НА КАРТАТА - Flexible Timer Card
// 
// ОСНОВНА ФУНКЦИОНАЛНОСТ:
// - Таймер с обратно броене с настройка на часове, минути и секунди
// - Аларма чрез switch устройство (*_alarm) 
// - Звучен сигнал чрез select устройство (*_ringtone)
// - Контрол на силата на звука чрез select устройство (*_volume)
// - Продължителност по подразбиране чрез number устройство (*_duration)
// - Визуален редактор за лесно конфигуриране
//
// КАК РАБОТИ:
// 1. Потребителят задава време чрез бутоните за часове/минути/секунди
// 2. При натискане на СТАРТ започва обратно броене
// 3. При достигане на 00:00 се активира алармата
// 4. Алармата включва switch устройство и звучен сигнал
// 5. Потребителят може да спре алармата с бутона "ИЗКЛЮЧИ АЛАРМА"
//
// КОНФИГУРАЦИОННИ ПАРАМЕТРИ:
// - signal: switch.*_alarm устройство за визуална/звукова аларма
// - ringtone: select.*_ringtone устройство с опции за звуци
// - volume: select.*_volume устройство с опции за сила на звука  
// - duration: number.*_duration устройство за продължителност по подразбиране
// - name: име на таймера за показване в интерфейса

class FlexibleTimerCard extends HTMLElement {
  // ИНИЦИАЛИЗИРАНЕ НА КОНФИГУРАЦИЯТА
  // Този метод се извиква от Home Assistant при зареждане на картата
  setConfig(config) {
    this.config = config;
    this.timerId = config.timer_id || 'default';
    this.name = config.name || 'Flexible Timer';
    this.signal = config.signal || null;
    this.ringtone = config.ringtone || null;
    this.duration = config.duration || null;
    this.volume = config.volume || null;
    
    const defaultDuration = 120;
    this.defaultSeconds = this.duration ? parseInt(this.duration) : defaultDuration;
    
    // РАЗДЕЛЯНЕ НА ВРЕМЕТО НА ЧАСОВЕ, МИНУТИ И СЕКУНДИ
    this.hours = Math.floor(this.defaultSeconds / 3600);
    this.minutes = Math.floor((this.defaultSeconds % 3600) / 60);
    this.seconds = this.defaultSeconds % 60;
    
    // СЪСТОЯНИЯ НА ТАЙМЕРА
    this.isActive = false;        // Дали таймерът работи
    this.lastExecution = null;    // Последно изпълнение
    this.remainingTime = 0;       // Оставащо време в секунди
    this.countdownInterval = null; // Интервал за обратното броене
    this.alarmActive = false;     // Дали алармата е активна
    
    // СЪЗДАВАНЕ НА Shadow DOM за изолирани стилове и функционалност
    this.attachShadow({ mode: 'open' });
    this._render();
    this._attachEventListeners();
  }

  // СВЪРЗВАНЕ С HOME ASSISTANT
  // Този метод предоставя достъп до Home Assistant обекта
  set hass(hass) {
    this._hass = hass;
  }

  // РЕНДИРАНЕ НА ПОТРЕБИТЕЛСКИЯ ИНТЕРФЕЙС
  // Създава HTML структурата и стиловете на картата
  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        /* ОСНОВНИ СТИЛОВЕ ЗА КАРТАТА */
        :host {
          display: block;
          width: 100%;
          max-width: 500px;
          margin: 0 auto;
          box-sizing: border-box;
        }
        
        /* КАРТА ОТ HOME ASSISTANT */
        ha-card {
          padding: 4% 3%;
          background: var(--card-background-color, white);
          border-radius: 12px;
          box-shadow: 0 4px 8px rgba(0,0,0,0.1);
          font-family: var(--paper-font-body1_-_font-family);
          width: 100%;
          box-sizing: border-box;
          display: flex;
          justify-content: center;
          align-items: center;
        }
        
        /* ОСНОВНО СЪДЪРЖАНИЕ */
        .card-content { 
          display: flex; 
          flex-direction: column; 
          gap: 3%; 
          width: 100%;
          max-width: 100%;
          align-items: center;
        }
        
        /* СЕКЦИИ С ФОН */
        .section { 
          background: rgba(0,0,0,0.03); 
          padding: 6% 4%; 
          border-radius: 8px; 
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }
        
        /* КОНТРОЛИ ЗА ЧАСОВЕ, МИНУТИ, СЕКУНДИ */
        .interval-controls { 
          display: grid; 
          grid-template-columns: 1fr 1fr 1fr; 
          gap: 0.5%; 
          margin-bottom: 3%; 
          width: 100%;
          max-width: 100%;
        }
        
        /* КОНТРОЛ ЗА ЕДНА ВРЕМЕВА ЕДИНИЦА */
        .number-control { 
          text-align: center; 
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }
        
        /* ГРУПА ОТ БУТОН, СТОЙНОСТ, БУТОН */
        .number-input { 
          display: flex; 
          flex-direction: column;
          align-items: center; 
          justify-content: center; 
          gap: 3%; 
          width: 100%;
        }
        
        /* ПОКАЗВАНЕ НА СТОЙНОСТТА (ч, м, с) */
        .value-display {
          font-size: clamp(26px, 7vw, 30px);
          min-width: 50px;
          text-align: center;
          margin: 3% 0;
          font-weight: bold;
          color: #ffffffff;
        }
        
        /* БУТОНИ ЗА СТАРТ/СПИРАНЕ/НУЛИРАНЕ */
        .control-buttons { 
          display: grid; 
          grid-template-columns: 1fr 1fr; 
          gap: 2%; 
          width: 100%;
          max-width: 100%;
        }
        
        /* ОБЩО ВРЕМЕ В ЦЕНТЪРА */
        .total-time { 
          text-align: center;
          padding: 3% 2%;
          background: #0a0a0a33;
          border-radius: 4px;
          font-size: clamp(36px, 9vw, 55px);
          width: 100%;
          margin: -25px auto -7px auto;
          word-wrap: break-word;
          overflow-wrap: break-word;
          font-weight: bold;
          color: #ffffff;
          order: -1;
          box-sizing: border-box;
        }
        
        /* СТИЛОВЕ ПРИ АКТИВНА АЛАРМА */
        .total-time.alarm {
          color: #f44336;
          animation: blink 1s infinite;
        }
        
        /* АНИМАЦИЯ ЗА МИГАНЕ ПРИ АЛАРМА */
        @keyframes blink {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
        
        /* ОБЩИ СТИЛОВЕ ЗА БУТОНИ */
        button { 
          padding: 8% 3%; 
          border: none; 
          border-radius: 100px; 
          cursor: pointer; 
          font-weight: bold; 
          font-size: clamp(11px, 2.5vw, 13px);
          min-height: 22px;
          width: 100%;
          box-sizing: border-box;
        }
        
        /* ЦВЕТОВЕ ЗА РАЗЛИЧНИТЕ БУТОНИ */
        .start-button { background: #4CAF50; color: white; }
        .stop-button { background: #f44336; color: white; }
        .reset-button { background: #ff9800; color: white; }
        .alarm-button { background: #f44336; color: white; animation: pulse 1s infinite; }
        
        /* АНИМАЦИЯ ЗА ПУЛСИРАНЕ ПРИ АЛАРМА */
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }
        
        /* СТАТУС ЛЕНТА */
        .status { 
          text-align: center; 
          padding: 3% 2%; 
          border-radius: 40px; 
          font-weight: bold; 
          font-size: clamp(11px, 2.5vw, 13px);
          width: 100%;
          margin: 12px auto -28px auto;
          box-sizing: border-box;
         }
        
        /* ЦВЕТОВЕ ЗА РАЗЛИЧНИ СЪСТОЯНИЯ */
        .status.active { background: rgba(76, 175, 80, 0.1); color: #4CAF50; }
        .status.inactive { background: rgba(244, 67, 54, 0.1); color: #f44336; }
        .status.alarm { background: rgba(244, 67, 54, 0.2); color: #f44336; animation: blink 1s infinite; }
        
        /* БУТОНИ С ТРИЪГЪЛНА ФОРМА ЗА НАГОРЕ/НАДОЛУ */
        .triangle-btn { 
          width: clamp(22px, 6vw, 24px);
          height: clamp(22px, 6vw, 24px);
          border-radius: 50%;
          border: 1px solid #ccc;
          background: white;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          padding: 0;
          position: relative;
        }
        
        .triangle-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        
        /* ТРИЪГЪЛНИК ЗА БУТОН НАГОРЕ */
        .triangle-up::before {
          content: '';
          width: 0;
          height: 0;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-bottom: 8px solid #333;
        }
        
        /* ТРИЪГЪЛНИК ЗА БУТОН НАДОЛУ */
        .triangle-down::before {
          content: '';
          width: 0;
          height: 0;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-top: 8px solid #333;
        }
        
        .triangle-btn:hover:not(:disabled) {
          background: #f0f0f0;
        }
        
        .triangle-btn:active:not(:disabled) {
          background: #e0e0e0;
        }
        
        /* РЕСПОНСИВЕН ДИЗАЙН ЗА РАЗЛИЧНИ ЕКРАНИ */
        @media (max-width: 600px) {
          ha-card {
            padding: 3% 2%;
          }
          
          .section {
            padding: 5% 3%;
          }
          
          .interval-controls {
            gap: 0.3%;
          }
          
          .number-input {
            gap: 2%;
          }
          
          button {
            padding: 8% 3%;
            min-height: 35px;
          }
          
          .value-display {
            font-size: clamp(20px, 5.5vw, 24px);
            min-width: 40px;
          }
          
          .triangle-btn {
            width: clamp(20px, 5.5vw, 22px);
            height: clamp(20px, 5.5vw, 22px);
          }
        }
        
        /* ДОПЪЛНИТЕЛНИ РЕСПОНСИВНИ СТИЛОВЕ */
        @media (max-width: 480px) {
          .interval-controls {
            grid-template-columns: 1fr 1fr 1fr;
            gap: 0.3%;
          }
          
          .number-control {
            margin-bottom: 0;
            flex-direction: column;
          }
          
          .number-input {
            width: 100%;
            flex-direction: column;
            justify-content: center;
            gap: 2%;
          }
          
          .total-time {
            font-size: clamp(28px, 7vw, 34px);
            margin: -20px auto -25px auto;
          }
          
          .value-display {
            font-size: clamp(18px, 5vw, 22px);
            min-width: 35px;
            margin: 2% 0;
          }
        }
        
        @media (max-width: 360px) {
          ha-card {
            padding: 2% 1%;
          }
          
          .section {
            padding: 4% 2%;
            width: 100%;
          }
          
          .total-time {
            font-size: clamp(24px, 6vw, 30px);
            margin: -15px auto -20px auto;
          }
          
          .interval-controls {
            grid-template-columns: 1fr 1fr 1fr;
            gap: 0.2%;
          }
          
          .number-control {
            flex-direction: column;
          }
          
          .number-input {
            width: 100%;
            flex-direction: column;
            justify-content: center;
            gap: 1%;
          }
          
          .value-display {
            font-size: clamp(16px, 4.5vw, 20px);
            min-width: 30px;
            margin: 1% 0;
          }
          
          .triangle-btn {
            width: clamp(18px, 5vw, 20px);
            height: clamp(18px, 5vw, 20px);
          }
        }
        
        @media (max-width: 320px) {
          .card-content {
            gap: 2%;
          }
          
          .total-time {
            font-size: clamp(20px, 5vw, 26px);
            margin: -10px auto -15px auto;
          }
          
          .interval-controls {
            grid-template-columns: 1fr 1fr 1fr;
            gap: 0.1%;
          }
          
          .value-display {
            font-size: clamp(14px, 4vw, 18px);
            min-width: 25px;
          }
          
          .triangle-btn {
            width: clamp(16px, 4.5vw, 18px);
            height: clamp(16px, 4.5vw, 18px);
          }
          
          .triangle-up::before {
            border-left: 4px solid transparent;
            border-right: 4px solid transparent;
            border-bottom: 6px solid #333;
          }
          
          .triangle-down::before {
            border-left: 4px solid transparent;
            border-right: 4px solid transparent;
            border-top: 6px solid #333;
          }
        }
      </style>
      
      <!-- ОСНОВНА HTML СТРУКТУРА -->
      <ha-card>
        <div class="card-content">
          <!-- ПОКАЗВАНЕ НА ОБЩОТО ВРЕМЕ -->
          <div class="total-time ${this.alarmActive ? 'alarm' : ''}" id="total-time">${this._getDisplayTime()}</div>
          
          <!-- СЕКЦИЯ С КОНТРОЛИТЕ ЗА ВРЕМЕ -->
          <div class="section">
            <div class="interval-controls">
              <!-- КОНТРОЛ ЗА ЧАСОВЕ -->
              <div class="number-control">
                <div class="number-input">
                  <button class="triangle-btn triangle-up" id="hours-up" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                  <div class="value-display" id="hours-value">${this.hours}ч</div>
                  <button class="triangle-btn triangle-down" id="hours-down" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                </div>
              </div>
              <!-- КОНТРОЛ ЗА МИНУТИ -->
              <div class="number-control">
                <div class="number-input">
                  <button class="triangle-btn triangle-up" id="minutes-up" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                  <div class="value-display" id="minutes-value">${this.minutes}м</div>
                  <button class="triangle-btn triangle-down" id="minutes-down" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                </div>
              </div>
              <!-- КОНТРОЛ ЗА СЕКУНДИ -->
              <div class="number-control">
                <div class="number-input">
                  <button class="triangle-btn triangle-up" id="seconds-up" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                  <div class="value-display" id="seconds-value">${this.seconds}с</div>
                  <button class="triangle-btn triangle-down" id="seconds-down" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                </div>
              </div>
            </div>
          </div>
          
          <!-- БУТОНИ ЗА УПРАВЛЕНИЕ -->
          <div class="control-buttons">
            <button class="${this.alarmActive ? 'alarm-button' : (this.isActive ? 'stop-button' : 'start-button')}" id="start-btn">
              ${this.alarmActive ? '🔔 ИЗКЛЮЧИ АЛАРМА' : (this.isActive ? '⏹️ СПИРАНЕ' : '▶️ СТАРТ')}
            </button>
            <button class="reset-button" id="reset-btn">🔄 НУЛИРАНЕ</button>
          </div>
          
          <!-- СТАТУС НА ТАЙМЕРА -->
          <div class="status ${this.alarmActive ? 'alarm' : (this.isActive ? 'active' : 'inactive')}" id="status">
            ${this.alarmActive ? '🔔 АЛАРМА! Таймерът приключи!' : (this.isActive ? '🟢 Таймерът е активен' : '🔴 Таймерът е спрян')}
          </div>
        </div>
      </ha-card>
    `;
  }

  // СВЪРЗВАНЕ НА СОБИТИЯТА КЪМ БУТОНИТЕ
  _attachEventListeners() {
    this.shadowRoot.getElementById('hours-down').onclick = () => this._adjustValue('hours', -1);
    this.shadowRoot.getElementById('hours-up').onclick = () => this._adjustValue('hours', 1);
    this.shadowRoot.getElementById('minutes-down').onclick = () => this._adjustValue('minutes', -1);
    this.shadowRoot.getElementById('minutes-up').onclick = () => this._adjustValue('minutes', 1);
    this.shadowRoot.getElementById('seconds-down').onclick = () => this._adjustValue('seconds', -1);
    this.shadowRoot.getElementById('seconds-up').onclick = () => this._adjustValue('seconds', 1);
    this.shadowRoot.getElementById('start-btn').onclick = () => this._toggleTimer();
    this.shadowRoot.getElementById('reset-btn').onclick = () => this._resetTimer();
  }

  // ПРОМЯНА НА СТОЙНОСТИТЕ НА ЧАСОВЕ/МИНУТИ/СЕКУНДИ
  _adjustValue(type, change) {
    if (!this.isActive && !this.alarmActive) {
      this[type] = Math.max(0, Math.min(type === 'hours' ? 24 : 59, this[type] + change));
      this._updateDisplay();
    }
  }

  // ФОРМАТИРАНЕ НА ВРЕМЕТО ЗА ПОКАЗВАНЕ
  _getDisplayTime() {
    if (this.alarmActive) {
      return "00:00";
    } else if (this.isActive && this.remainingTime > 0) {
      const hours = Math.floor(this.remainingTime / 3600);
      const minutes = Math.floor((this.remainingTime % 3600) / 60);
      const seconds = this.remainingTime % 60;
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    } else {
      return `${this.hours}ч ${this.minutes}м ${this.seconds}с`;
    }
  }

  // ОБНОВЯВАНЕ НА ПОКАЗВАНИТЕ СТОЙНОСТИ
  _updateDisplay() {
    if (this.shadowRoot) {
      this.shadowRoot.getElementById('hours-value').textContent = `${this.hours}ч`;
      this.shadowRoot.getElementById('minutes-value').textContent = `${this.minutes}м`;
      this.shadowRoot.getElementById('seconds-value').textContent = `${this.seconds}с`;
      this.shadowRoot.getElementById('total-time').textContent = this._getDisplayTime();
    }
  }

  // АКТИВИРАНЕ НА АЛАРМАТА
  // Този метод се извиква при достигане на 00:00
  _activateAlarm() {
    this.alarmActive = true;
    
    // АКТИВИРАНЕ НА SWITCH УСТРОЙСТВОТО ЗА АЛАРМА
    if (this.signal && this._hass) {
      this._hass.callService('switch', 'turn_on', {
        entity_id: this.signal
      });
    }
    
    // ВЪЗПРОИЗВЕЖДАНЕ НА ЗВУКОВ СИГНАЛ
    if (this.ringtone && this._hass) {
      const serviceData = {
        entity_id: this.ringtone,
        media_content_id: 'ringtone',
        media_content_type: 'music'
      };
      
      // ЗАДАВАНЕ НА СИЛАТА НА ЗВУКА АКО Е КОНФИГУРИРАНА
      if (this.volume) {
        serviceData.extra = {
          volume_level: parseFloat(this.volume) / 100
        };
      }
      
      this._hass.callService('media_player', 'play_media', serviceData);
    }
    
    // СЪЗДАВАНЕ НА ИЗВЕСТВЕНИЕ В HOME ASSISTANT
    if (this._hass) {
      this._hass.callService('persistent_notification', 'create', {
        message: `Таймер ${this.name} приключи!`,
        title: 'АЛАРМА!'
      });
    }
    
    // ПРЕРИСУВАНЕ НА ИНТЕРФЕЙСА С АКТИВНА АЛАРМА
    this._render();
    this._attachEventListeners();
  }

  // ДЕАКТИВИРАНЕ НА АЛАРМАТА
  _deactivateAlarm() {
    this.alarmActive = false;
    
    // ИЗКЛЮЧВАНЕ НА SWITCH УСТРОЙСТВОТО ЗА АЛАРМА
    if (this.signal && this._hass) {
      this._hass.callService('switch', 'turn_off', {
        entity_id: this.signal
      });
    }
    
    // СПИРАНЕ НА ЗВУКОВИЯ СИГНАЛ
    if (this.ringtone && this._hass) {
      this._hass.callService('media_player', 'media_stop', {
        entity_id: this.ringtone
      });
    }
    
    // ПРЕРИСУВАНЕ НА ИНТЕРФЕЙСА БЕЗ АКТИВНА АЛАРМА
    this._render();
    this._attachEventListeners();
  }

  // СТАРТИРАНЕ НА ОБРАТНОТО БРОЕНЕ
  _startCountdown() {
    this.remainingTime = this.hours * 3600 + this.minutes * 60 + this.seconds;
    
    // СЪЗДАВАНЕ НА ИНТЕРВАЛ ЗА ОБРАТНО БРОЕНЕ (1 СЕКУНДА)
    this.countdownInterval = setInterval(() => {
      this.remainingTime--;
      
      // ПРИ ДОСТИГАНЕ НА 0 СЕ АКТИВИРА АЛАРМАТА
      if (this.remainingTime <= 0) {
        this._stopCountdown();
        this._activateAlarm();
      }
      
      this._updateDisplay();
    }, 1000);
  }

  // СПИРАНЕ НА ОБРАТНОТО БРОЕНЕ
  _stopCountdown() {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    this.remainingTime = 0;
    this.isActive = false;
  }

  // ПРЕВКЛЮЧВАНЕ НА ТАЙМЕРА (СТАРТ/СТОП/ИЗКЛЮЧИ АЛАРМА)
  _toggleTimer() {
    if (this.alarmActive) {
      // ИЗКЛЮЧВАНЕ НА АКТИВНА АЛАРМА
      this._deactivateAlarm();
    } else if (this.isActive) {
      // СПИРАНЕ НА АКТИВЕН ТАЙМЕР
      this._stopCountdown();
      this.isActive = false;
    } else {
      // СТАРТИРАНЕ НА ТАЙМЕРА
      if (this.hours === 0 && this.minutes === 0 && this.seconds === 0) {
        // АКО ВРЕМЕТО Е 00:00:00, ЗАРЕЖДА СЕ ПРОДЪЛЖИТЕЛНОСТТА ПО ПОДРАЗБИРАНЕ
        this.seconds = this.defaultSeconds % 60;
        this.minutes = Math.floor((this.defaultSeconds % 3600) / 60);
        this.hours = Math.floor(this.defaultSeconds / 3600);
      }
      this.isActive = true;
      this._startCountdown();
      
      // СЪЗДАВАНЕ НА ИЗВЕСТВЕНИЕ ЗА СТАРТИРАНЕ
      if (this._hass) {
        this._hass.callService('persistent_notification', 'create', {
          message: `Таймер ${this.name} стартиран за ${this.hours}ч ${this.minutes}м ${this.seconds}с`
        });
      }
    }
    
    // ПРЕРИСУВАНЕ НА ИНТЕРФЕЙСА С НОВОТО СЪСТОЯНИЕ
    this._render();
    this._attachEventListeners();
  }

  // НУЛИРАНЕ НА ТАЙМЕРА
  _resetTimer() {
    this._stopCountdown();
    this._deactivateAlarm();
    this.seconds = this.defaultSeconds % 60;
    this.minutes = Math.floor((this.defaultSeconds % 3600) / 60);
    this.hours = Math.floor(this.defaultSeconds / 3600);
    this.isActive = false;
    this.remainingTime = 0;
    this._updateDisplay();
  }

  // ✅ ДОБАВЕНИ МЕТОДИ ЗА ВИЗУАЛЕН РЕДАКТОР
  // Този метод се извиква от Home Assistant за създаване на редактора
  static getConfigElement() {
    return document.createElement("flexible-timer-card-editor");
  }

  // ПОДРАЗБИРАЩА СЕ КОНФИГУРАЦИЯ ЗА РЕДАКТОРА
  static getStubConfig() {
    return {
      name: "Flexible Timer",
      timer_id: "default",
      signal: null,
      ringtone: null,
      duration: 120,
      volume: null
    };
  }
}

// ВИЗУАЛЕН РЕДАКТОР С АВТОМАТИЧНО ЗАРЕЖДАНЕ НА _ringtone И _volume
// 
// ФУНКЦИОНАЛНОСТ НА РЕДАКТОРА:
// 1. Показва списък с налични switch.*_alarm устройства
// 2. Автоматично зарежда съответните _ringtone, _volume и _duration устройства
// 3. Предоставя падащи менюта за избор на ringtone и volume опции
// 4. Позволява ръчно задаване на продължителност по подразбиране
// 5. Визуализира избраната конфигурация
//
// КАК РАБОТИ:
// - Потребителят избира switch устройство за аларма
// - Редакторът автоматично намира съответните _ringtone, _volume устройства
// - Зарежда опциите от select устройствата в падащи менюта
// - Потребителят конфигурира настройките чрез падащи менюта и полета

class FlexibleTimerCardEditor extends HTMLElement {
  constructor() {
    super();
    this._hass = null;
    this._config = null;
    this._deviceId = null;
  }

  // ИНИЦИАЛИЗИРАНЕ НА КОНФИГУРАЦИЯТА НА РЕДАКТОРА
  setConfig(config) {
    this._config = config;
    setTimeout(() => this._render(), 0);
  }

  // СВЪРЗВАНЕ С HOME ASSISTANT
  set hass(hass) {
    this._hass = hass;
    if (this.isConnected) {
      this._loadAlarmSwitches();
    }
  }

  // СЪЗДАВАНЕ НА DOM ЕЛЕМЕНТА
  connectedCallback() {
    this._render();
  }

  // РЕНДИРАНЕ НА ИНТЕРФЕЙСА НА РЕДАКТОРА
  _render() {
    if (this.innerHTML) {
      return;
    }

    try {
      this.innerHTML = `
        <div style="padding: 16px;">
          <!-- ИЗБОР НА ОСНОВЕН SWITCH ЗА АЛАРМА -->
          <div style="margin-bottom: 16px;">
            <label style="display: block; margin-bottom: 4px; font-weight: bold;">
              Изберете устройство за възпроизвеждане на аларма (задължително):*
            </label>
            <select id="alarm-switch" style="width: 100%; padding: 8px; border: 1px solid var(--divider-color); border-radius: 4px;">
              <option value="">-- Зареждане на alarm switches... --</option>
            </select>
            <div style="font-size: 12px; color: var(--secondary-text-color); margin-top: 4px;">
              Показва всички switch устройства с име съдържащо "alarm"
            </div>
          </div>
          
          <!-- СЕКЦИЯ ЗА ДОПЪЛНИТЕЛНИ УСТРОЙСТВА (ПОКАЗВАНА СЛЕД ИЗБОР НА SWITCH) -->
          <div id="other-devices-section" style="display: none;">
            <!-- ИЗБОР НА ЗВУЧЕН СИГНАЛ -->
            <div style="margin-bottom: 16px;">
              <label style="display: block; margin-bottom: 4px; font-weight: bold;">
                Изберете звуковият сигнал (опция):
              </label>
              <select id="ringtone-select" style="width: 100%; padding: 8px; border: 1px solid var(--divider-color); border-radius: 4px;">
                <option value="">-- Зареждане на ringtone опции... --</option>
              </select>
              <div style="font-size: 12px; color: var(--secondary-text-color); margin-top: 4px;">
                Листата с устройства за възпроизвеждане на звук (ringtone), ако тя не е налична, то означава че няма тази опция вашето устройство. То ще трябва да го нагстроите ръчно в конфигурацията на усройството.
              </div>
            </div>
            
            <!-- ИЗБОР НА СИЛА НА ЗВУКА -->
            <div style="margin-bottom: 16px;">
              <label style="display: block; margin-bottom: 4px; font-weight: bold;">
                Избор на сила на звука (опция):
              </label>
              <select id="volume-select" style="width: 100%; padding: 8px; border: 1px solid var(--divider-color); border-radius: 4px;">
                <option value="">-- Зареждане на volume опции... --</option>
              </select>
              <div style="font-size: 12px; color: var(--secondary-text-color); margin-top: 4px;">
                Листата с устройства за контрол на силата на звука (volume), ако тя не е налична, то означава че няма тази опция вашето устройство. То ще трябва да го нагстроите ръчно в конфигурацията на усройството.
              </div>
            </div>
            
            <!-- ЗАДАВАНЕ НА ПРОДЪЛЖИТЕЛНОСТ ПО ПОДРАЗБИРАНЕ -->
            <div style="margin-bottom: 16px;">
              <label style="display: block; margin-bottom: 4px; font-weight: bold;">
                Задайте продължителност по подразбиране (в секунди)(опция):
              </label>
              <input 
                type="number" 
                id="duration-input" 
                min="1" 
                max="86400" 
                style="width: 100%; padding: 8px; border: 1px solid var(--divider-color); border-radius: 4px;"
                placeholder="120"
              >
              <div style="font-size: 12px; color: var(--secondary-text-color); margin-top: 4px;">
                Продължителност в секунди при нулиране (макс. 86400 = 24 часа). Ако не е зададена, по подразбиране е 2 минути (120 секунди).
              </div>
            </div>
          </div>
          
          <!-- ВИЗУАЛИЗАЦИЯ НА ИЗБРАНАТА КОНФИГУРАЦИЯ -->
          <div id="selected-devices" style="margin-top: 16px; padding: 12px; background: rgba(0,0,0,0.03); border-radius: 4px; display: none;">
            <h4 style="margin: 0 0 8px 0;">Конфигурация:</h4>
            <div id="selected-list" style="font-size: 12px;"></div>
          </div>
        </div>
      `;
      
      this._setupEventListeners();
      this._loadCurrentValues();
      if (this._hass) {
        this._loadAlarmSwitches();
      }
    } catch (error) {
      console.error('Грешка при рендиране на редактора:', error);
    }
  }
  
  // СВЪРЗВАНЕ НА СОБИТИЯТА КЪМ ЕЛЕМЕНТИТЕ НА РЕДАКТОРА
  _setupEventListeners() {
    const alarmSwitch = this.querySelector('#alarm-switch');
    const ringtoneSelect = this.querySelector('#ringtone-select');
    const volumeSelect = this.querySelector('#volume-select');
    const durationInput = this.querySelector('#duration-input');
    
    if (alarmSwitch) {
      alarmSwitch.addEventListener('change', () => this._onAlarmSwitchChange());
    }
    
    if (ringtoneSelect) {
      ringtoneSelect.addEventListener('change', () => this._updateConfig());
    }
    
    if (volumeSelect) {
      volumeSelect.addEventListener('change', () => this._updateConfig());
    }
    
    if (durationInput) {
      durationInput.addEventListener('input', () => this._updateConfig());
    }
  }
  
  // ЗАРЕЖДАНЕ НА ТЕКУЩИТЕ СТОЙНОСТИ ОТ КОНФИГУРАЦИЯТА
  _loadCurrentValues() {
    const durationInput = this.querySelector('#duration-input');
    
    if (durationInput && this._config.duration) {
      durationInput.value = this._config.duration;
    }
  }
  
  // ЗАРЕЖДАНЕ НА НАЛИЧНИТЕ ALARM SWITCH УСТРОЙСТВА
  _loadAlarmSwitches() {
    if (!this._hass || !this._hass.states) {
      return;
    }

    const alarmSwitch = this.querySelector('#alarm-switch');
    if (!alarmSwitch) {
      return;
    }
    
    // ФИЛТРИРАНЕ НА SWITCH УСТРОЙСТВА, КОИТО ЗАВЪРШВАТ НА _alarm
    const alarmSwitches = Object.keys(this._hass.states).filter(entityId => 
      entityId.startsWith('switch.') && entityId.endsWith('_alarm')
    );
    
    alarmSwitch.innerHTML = '<option value="">-- Изберете alarm switch --</option>';
    
    // ДОБАВЯНЕ НА ВСЯКО SWITCH УСТРОЙСТВО КЪМ ПАДАЩОТО МЕНЮ
    alarmSwitches.forEach(entityId => {
      const stateObj = this._hass.states[entityId];
      const friendlyName = stateObj.attributes.friendly_name || entityId;
      const option = document.createElement('option');
      option.value = entityId;
      option.textContent = `${friendlyName} (${entityId})`;
      
      // АКО УСТРОЙСТВОТО Е ВЕЧЕ ИЗБРАНО В КОНФИГУРАЦИЯТА, ОТБЕЛЕЖАМЕ ГО
      if (entityId === this._config.signal) {
        option.selected = true;
        this._extractDeviceIdAndLoadOthers(entityId);
      }
      
      alarmSwitch.appendChild(option);
    });

    if (alarmSwitches.length === 0) {
      alarmSwitch.innerHTML = '<option value="">-- Няма намерени alarm switches --</option>';
    }
  }
  
  // ОБРАБОТКА НА ПРОМЯНАТА НА ИЗБРАНОТО SWITCH УСТРОЙСТВО
  _onAlarmSwitchChange() {
    const alarmSwitch = this.querySelector('#alarm-switch');
    if (!alarmSwitch || !alarmSwitch.value) {
      this._hideOtherDevices();
      return;
    }
    
    const selectedEntityId = alarmSwitch.value;
    this._extractDeviceIdAndLoadOthers(selectedEntityId);
    this._updateConfig();
  }
  
  // ИЗВЛИЧАНЕ НА DEVICE ID ОТ ENTITY ID И ЗАРЕЖДАНЕ НА СВЪРЗАНИТЕ УСТРОЙСТВА
  _extractDeviceIdAndLoadOthers(entityId) {
    const match = entityId.match(/^switch\.(.+)_alarm$/);
    if (!match) {
      this._hideOtherDevices();
      return;
    }
    
    this._deviceId = match[1];
    this._loadOtherDevices(this._deviceId);
  }
  
  // ЗАРЕЖДАНЕ НА СВЪРЗАНИТЕ УСТРОЙСТВА (_ringtone, _volume, _duration)
  _loadOtherDevices(deviceId) {
    if (!this._hass || !this._hass.states || !deviceId) {
      return;
    }

    const otherDevicesSection = this.querySelector('#other-devices-section');
    const ringtoneSelect = this.querySelector('#ringtone-select');
    const volumeSelect = this.querySelector('#volume-select');
    
    if (!otherDevicesSection || !ringtoneSelect || !volumeSelect) {
      return;
    }
    
    // ТЪРСЕНЕ НА _ringtone, _volume И _duration УСТРОЙСТВА СЪС СЪЩИЯ DEVICE ID
    const allDevices = Object.keys(this._hass.states);
    const ringtoneDevice = allDevices.find(entityId => 
      entityId.includes(deviceId) && entityId.endsWith('_ringtone')
    );
    
    const volumeDevice = allDevices.find(entityId => 
      entityId.includes(deviceId) && entityId.endsWith('_volume')
    );
    
    const durationDevice = allDevices.find(entityId => 
      entityId.includes(deviceId) && entityId.endsWith('_duration')
    );
    
    // ЗАРЕЖДАНЕ НА ОПЦИИТЕ ЗА ЗВУЧЕН СИГНАЛ
    ringtoneSelect.innerHTML = '<option value="">-- Изберете звучен сигнал --</option>';
    if (ringtoneDevice) {
      const ringtoneState = this._hass.states[ringtoneDevice];
      const options = ringtoneState.attributes.options || [];
      
      // ДОБАВЯНЕ НА ВСЯКА ОПЦИЯ КЪМ ПАДАЩОТО МЕНЮ
      options.forEach(option => {
        const optionElement = document.createElement('option');
        optionElement.value = option;
        optionElement.textContent = option;
        
        // АКО ОПЦИЯТА Е ВЕЧЕ ИЗБРАНА В КОНФИГУРАЦИЯТА, ОТБЕЛЕЖАМЕ Я
        if (option === this._config.ringtone) {
          optionElement.selected = true;
        }
        
        ringtoneSelect.appendChild(optionElement);
      });
    }
    
    // ЗАРЕЖДАНЕ НА ОПЦИИТЕ ЗА СИЛА НА ЗВУКА
    volumeSelect.innerHTML = '<option value="">-- Изберете сила на звука --</option>';
    if (volumeDevice) {
      const volumeState = this._hass.states[volumeDevice];
      const options = volumeState.attributes.options || [];
      
      // ДОБАВЯНЕ НА ВСЯКА ОПЦИЯ КЪМ ПАДАЩОТО МЕНЮ
      options.forEach(option => {
        const optionElement = document.createElement('option');
        optionElement.value = option;
        optionElement.textContent = option;
        
        // АКО ОПЦИЯТА Е ВЕЧЕ ИЗБРАНА В КОНФИГУРАЦИЯТА, ОТБЕЛЕЖАМЕ Я
        if (option === this._config.volume) {
          optionElement.selected = true;
        }
        
        volumeSelect.appendChild(optionElement);
      });
    }
    
    // ПОКАЗВАНЕ НА СЕКЦИЯТА С ДОПЪЛНИТЕЛНИ УСТРОЙСТВА
    otherDevicesSection.style.display = 'block';
    this._updateSelectedDevicesDisplay();
  }
  
  // СКРИВАНЕ НА СЕКЦИЯТА С ДОПЪЛНИТЕЛНИ УСТРОЙСТВА
  _hideOtherDevices() {
    const otherDevicesSection = this.querySelector('#other-devices-section');
    const selectedDevicesSection = this.querySelector('#selected-devices');
    
    if (otherDevicesSection) {
      otherDevicesSection.style.display = 'none';
    }
    if (selectedDevicesSection) {
      selectedDevicesSection.style.display = 'none';
    }
  }
  
  // ОБНОВЯВАНЕ НА ПОКАЗВАНЕТО НА ИЗБРАНАТА КОНФИГУРАЦИЯ
  _updateSelectedDevicesDisplay() {
    const alarmSwitch = this.querySelector('#alarm-switch');
    const ringtoneSelect = this.querySelector('#ringtone-select');
    const volumeSelect = this.querySelector('#volume-select');
    const durationInput = this.querySelector('#duration-input');
    const selectedDevicesSection = this.querySelector('#selected-devices');
    const selectedList = this.querySelector('#selected-list');
    
    if (!alarmSwitch || !selectedDevicesSection || !selectedList) {
      return;
    }
    
    const selectedAlarm = alarmSwitch.value;
    const selectedRingtone = ringtoneSelect ? ringtoneSelect.value : null;
    const selectedVolume = volumeSelect ? volumeSelect.value : null;
    const selectedDuration = durationInput ? durationInput.value : null;
    
    let html = '';
    
    // ДОБАВЯНЕ НА ИНФОРМАЦИЯ ЗА ИЗБРАНАТА АЛАРМА
    if (selectedAlarm) {
      const alarmState = this._hass.states[selectedAlarm];
      const alarmName = alarmState?.attributes.friendly_name || selectedAlarm;
      html += `<div>🔊 <strong>Аларма:</strong> ${alarmName}</div>`;
    }
    
    // ДОБАВЯНЕ НА ИНФОРМАЦИЯ ЗА ИЗБРАН ЗВУЧЕН СИГНАЛ
    if (selectedRingtone) {
      html += `<div>🎵 <strong>Звучен сигнал:</strong> ${selectedRingtone}</div>`;
    }
    
    // ДОБАВЯНЕ НА ИНФОРМАЦИЯ ЗА ИЗБРАНА СИЛА НА ЗВУКА
    if (selectedVolume) {
      html += `<div>🔈 <strong>Сила на звука:</strong> ${selectedVolume}</div>`;
    }
    
    // ДОБАВЯНЕ НА ИНФОРМАЦИЯ ЗА ИЗБРАНА ПРОДЪЛЖИТЕЛНОСТ
    if (selectedDuration) {
      html += `<div>⏱️ <strong>Продължителност:</strong> ${selectedDuration} секунди</div>`;
    }
    
    // ПОКАЗВАНЕ ИЛИ СКРИВАНЕ НА СЕКЦИЯТА С КОНФИГУРАЦИЯТА
    if (html) {
      selectedList.innerHTML = html;
      selectedDevicesSection.style.display = 'block';
    } else {
      selectedDevicesSection.style.display = 'none';
    }
  }
  
  // ОБНОВЯВАНЕ НА КОНФИГУРАЦИЯТА ПРИ ПРОМЯНА НА СТОЙНОСТИТЕ
  _updateConfig() {
    const alarmSwitch = this.querySelector('#alarm-switch');
    const ringtoneSelect = this.querySelector('#ringtone-select');
    const volumeSelect = this.querySelector('#volume-select');
    const durationInput = this.querySelector('#duration-input');
    
    if (!alarmSwitch) return;

    // СЪЗДАВАНЕ НА НОВА КОНФИГУРАЦИЯ С АКТУАЛНИТЕ СТОЙНОСТИ
    const newConfig = {
      ...this._config,
      signal: alarmSwitch.value || null,
      ringtone: ringtoneSelect ? (ringtoneSelect.value || null) : null,
      volume: volumeSelect ? (volumeSelect.value || null) : null,
      duration: durationInput ? (durationInput.value || null) : null
    };
    
    this._updateSelectedDevicesDisplay();
    
    // ИЗПРАЩАНЕ НА СОБИТИЕ ЗА ПРОМЯНА НА КОНФИГУРАЦИЯТА
    const event = new Event('config-changed', {
      bubbles: true,
      composed: true
    });
    event.detail = { config: newConfig };
    this.dispatchEvent(event);
  }
}

// ✅ РЕГИСТРАЦИЯ НА КАРТАТА И РЕДАКТОРА В СИСТЕМАТА
customElements.define("flexible-timer-card", FlexibleTimerCard);
customElements.define("flexible-timer-card-editor", FlexibleTimerCardEditor);

// ГЛОБАЛНА КОНФИГУРАЦИЯ ЗА LOVELACE
// Това позволява на Home Assistant да разпознае картата като валидна
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'flexible-timer-card',
  name: 'Flexible Timer Card',
  description: 'Персонализирана карта за таймер с обратно броене',
  preview: true,
  documentationURL: 'https://pasevsu.github.io/',
  configurable: true
});

// СЪОБЩЕНИЕ ЗА УСПЕШНО ЗАРЕЖДАНЕ В КОНЗОЛАТА
console.info(
  '%c FLEXIBLE TIMER CARD %c 1.0.0 - Loaded Successfully',
  'color: white; background: #4CAF50; font-weight: bold; padding: 4px 8px;',
  'color: #4CAF50; background: white; font-weight: bold; padding: 4px 8px;'
);