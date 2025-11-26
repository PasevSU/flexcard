// 🔧 MAIN CARD FILE - Flexible Timer Card
// 
// MAIN FUNCTIONALITY:
// - Countdown timer with hours, minutes and seconds configuration
// - Alarm via switch device (*_alarm) 
// - Sound signal via select device (*_ringtone)
// - Volume control via select device (*_volume)
// - Default duration via number device (*_duration)
// - Visual editor for easy configuration
//
// HOW IT WORKS:
// 1. User sets time using hour/minute/second buttons
// 2. When START is pressed, countdown begins
// 3. When 00:00 is reached, alarm is activated
// 4. Alarm activates switch device and sound signal
// 5. User can stop alarm with "TURN OFF ALARM" button
//
// CONFIGURATION PARAMETERS:
// - signal: switch.*_alarm device for visual/sound alarm
// - ringtone: select.*_ringtone device with sound options
// - volume: select.*_volume device with volume level options  
// - duration: number.*_duration device for default duration
// - name: timer name for display in interface

class FlexibleTimerCard extends HTMLElement {
  // CONFIGURATION INITIALIZATION
  // This method is called by Home Assistant when loading the card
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
    
    // SPLITTING TIME INTO HOURS, MINUTES AND SECONDS
    this.hours = Math.floor(this.defaultSeconds / 3600);
    this.minutes = Math.floor((this.defaultSeconds % 3600) / 60);
    this.seconds = this.defaultSeconds % 60;
    
    // TIMER STATES
    this.isActive = false;        // Whether timer is running
    this.lastExecution = null;    // Last execution
    this.remainingTime = 0;       // Remaining time in seconds
    this.countdownInterval = null; // Countdown interval
    this.alarmActive = false;     // Whether alarm is active
    
    // CREATING Shadow DOM for isolated styles and functionality
    this.attachShadow({ mode: 'open' });
    this._render();
    this._attachEventListeners();
  }

  // CONNECTION TO HOME ASSISTANT
  // This method provides access to Home Assistant object
  set hass(hass) {
    this._hass = hass;
  }

  // RENDERING USER INTERFACE
  // Creates HTML structure and card styles
  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        /* MAIN CARD STYLES */
        :host {
          display: block;
          width: 100%;
          max-width: 500px;
          margin: 0 auto;
          box-sizing: border-box;
        }
        
        /* HOME ASSISTANT CARD */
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
        
        /* MAIN CONTENT */
        .card-content { 
          display: flex; 
          flex-direction: column; 
          gap: 3%; 
          width: 100%;
          max-width: 100%;
          align-items: center;
        }
        
        /* SECTIONS WITH BACKGROUND */
        .section { 
          background: rgba(0,0,0,0.03); 
          padding: 6% 4%; 
          border-radius: 8px; 
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }
        
        /* HOURS, MINUTES, SECONDS CONTROLS */
        .interval-controls { 
          display: grid; 
          grid-template-columns: 1fr 1fr 1fr; 
          gap: 0.5%; 
          margin-bottom: 3%; 
          width: 100%;
          max-width: 100%;
        }
        
        /* CONTROL FOR ONE TIME UNIT */
        .number-control { 
          text-align: center; 
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }
        
        /* GROUP OF BUTTON, VALUE, BUTTON */
        .number-input { 
          display: flex; 
          flex-direction: column;
          align-items: center; 
          justify-content: center; 
          gap: 3%; 
          width: 100%;
        }
        
        /* VALUE DISPLAY (h, m, s) */
        .value-display {
          font-size: clamp(26px, 7vw, 30px);
          min-width: 50px;
          text-align: center;
          margin: 3% 0;
          font-weight: bold;
          color: #ffffffff;
        }
        
        /* START/STOP/RESET BUTTONS */
        .control-buttons { 
          display: grid; 
          grid-template-columns: 1fr 1fr; 
          gap: 2%; 
          width: 100%;
          max-width: 100%;
        }
        
        /* TOTAL TIME IN CENTER */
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
        
        /* STYLES FOR ACTIVE ALARM */
        .total-time.alarm {
          color: #f44336;
          animation: blink 1s infinite;
        }
        
        /* BLINK ANIMATION FOR ALARM */
        @keyframes blink {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
        
        /* GENERAL BUTTON STYLES */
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
        
        /* COLORS FOR DIFFERENT BUTTONS */
        .start-button { background: #4CAF50; color: white; }
        .stop-button { background: #f44336; color: white; }
        .reset-button { background: #ff9800; color: white; }
        .alarm-button { background: #f44336; color: white; animation: pulse 1s infinite; }
        
        /* PULSE ANIMATION FOR ALARM */
        @keyframes pulse {
          0% { transform: scale(1); }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); }
        }
        
        /* STATUS BAR */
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
        
        /* COLORS FOR DIFFERENT STATES */
        .status.active { background: rgba(76, 175, 80, 0.1); color: #4CAF50; }
        .status.inactive { background: rgba(244, 67, 54, 0.1); color: #f44336; }
        .status.alarm { background: rgba(244, 67, 54, 0.2); color: #f44336; animation: blink 1s infinite; }
        
        /* TRIANGLE BUTTONS FOR UP/DOWN */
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
        
        /* TRIANGLE FOR UP BUTTON */
        .triangle-up::before {
          content: '';
          width: 0;
          height: 0;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-bottom: 8px solid #333;
        }
        
        /* TRIANGLE FOR DOWN BUTTON */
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
        
        /* RESPONSIVE DESIGN FOR DIFFERENT SCREENS */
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
        
        /* ADDITIONAL RESPONSIVE STYLES */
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
      
      <!-- MAIN HTML STRUCTURE -->
      <ha-card>
        <div class="card-content">
          <!-- TOTAL TIME DISPLAY -->
          <div class="total-time ${this.alarmActive ? 'alarm' : ''}" id="total-time">${this._getDisplayTime()}</div>
          
          <!-- TIME CONTROLS SECTION -->
          <div class="section">
            <div class="interval-controls">
              <!-- HOURS CONTROL -->
              <div class="number-control">
                <div class="number-input">
                  <button class="triangle-btn triangle-up" id="hours-up" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                  <div class="value-display" id="hours-value">${this.hours}h</div>
                  <button class="triangle-btn triangle-down" id="hours-down" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                </div>
              </div>
              <!-- MINUTES CONTROL -->
              <div class="number-control">
                <div class="number-input">
                  <button class="triangle-btn triangle-up" id="minutes-up" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                  <div class="value-display" id="minutes-value">${this.minutes}m</div>
                  <button class="triangle-btn triangle-down" id="minutes-down" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                </div>
              </div>
              <!-- SECONDS CONTROL -->
              <div class="number-control">
                <div class="number-input">
                  <button class="triangle-btn triangle-up" id="seconds-up" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                  <div class="value-display" id="seconds-value">${this.seconds}s</div>
                  <button class="triangle-btn triangle-down" id="seconds-down" ${this.isActive || this.alarmActive ? 'disabled' : ''}></button>
                </div>
              </div>
            </div>
          </div>
          
          <!-- CONTROL BUTTONS -->
          <div class="control-buttons">
            <button class="${this.alarmActive ? 'alarm-button' : (this.isActive ? 'stop-button' : 'start-button')}" id="start-btn">
              ${this.alarmActive ? '🔔 TURN OFF ALARM' : (this.isActive ? '⏹️ STOP' : '▶️ START')}
            </button>
            <button class="reset-button" id="reset-btn">🔄 RESET</button>
          </div>
          
          <!-- TIMER STATUS -->
          <div class="status ${this.alarmActive ? 'alarm' : (this.isActive ? 'active' : 'inactive')}" id="status">
            ${this.alarmActive ? '🔔 ALARM! Timer finished!' : (this.isActive ? '🟢 Timer is active' : '🔴 Timer is stopped')}
          </div>
        </div>
      </ha-card>
    `;
  }

  // ATTACHING EVENTS TO BUTTONS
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

  // ADJUSTING HOURS/MINUTES/SECONDS VALUES
  _adjustValue(type, change) {
    if (!this.isActive && !this.alarmActive) {
      this[type] = Math.max(0, Math.min(type === 'hours' ? 24 : 59, this[type] + change));
      this._updateDisplay();
    }
  }

  // FORMATTING TIME FOR DISPLAY
  _getDisplayTime() {
    if (this.alarmActive) {
      return "00:00";
    } else if (this.isActive && this.remainingTime > 0) {
      const hours = Math.floor(this.remainingTime / 3600);
      const minutes = Math.floor((this.remainingTime % 3600) / 60);
      const seconds = this.remainingTime % 60;
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    } else {
      return `${this.hours}h ${this.minutes}m ${this.seconds}s`;
    }
  }

  // UPDATING DISPLAYED VALUES
  _updateDisplay() {
    if (this.shadowRoot) {
      this.shadowRoot.getElementById('hours-value').textContent = `${this.hours}h`;
      this.shadowRoot.getElementById('minutes-value').textContent = `${this.minutes}m`;
      this.shadowRoot.getElementById('seconds-value').textContent = `${this.seconds}s`;
      this.shadowRoot.getElementById('total-time').textContent = this._getDisplayTime();
    }
  }

  // ACTIVATING ALARM
  // This method is called when 00:00 is reached
  _activateAlarm() {
    this.alarmActive = true;
    
    // ACTIVATING SWITCH DEVICE FOR ALARM
    if (this.signal && this._hass) {
      this._hass.callService('switch', 'turn_on', {
        entity_id: this.signal
      });
    }
    
    // PLAYING SOUND SIGNAL
    if (this.ringtone && this._hass) {
      const serviceData = {
        entity_id: this.ringtone,
        media_content_id: 'ringtone',
        media_content_type: 'music'
      };
      
      // SETTING VOLUME LEVEL IF CONFIGURED
      if (this.volume) {
        serviceData.extra = {
          volume_level: parseFloat(this.volume) / 100
        };
      }
      
      this._hass.callService('media_player', 'play_media', serviceData);
    }
    
    // CREATING NOTIFICATION IN HOME ASSISTANT
    if (this._hass) {
      this._hass.callService('persistent_notification', 'create', {
        message: `Timer ${this.name} finished!`,
        title: 'ALARM!'
      });
    }
    
    // RE-RENDERING INTERFACE WITH ACTIVE ALARM
    this._render();
    this._attachEventListeners();
  }

  // DEACTIVATING ALARM
  _deactivateAlarm() {
    this.alarmActive = false;
    
    // TURNING OFF SWITCH DEVICE FOR ALARM
    if (this.signal && this._hass) {
      this._hass.callService('switch', 'turn_off', {
        entity_id: this.signal
      });
    }
    
    // STOPPING SOUND SIGNAL
    if (this.ringtone && this._hass) {
      this._hass.callService('media_player', 'media_stop', {
        entity_id: this.ringtone
      });
    }
    
    // RE-RENDERING INTERFACE WITHOUT ACTIVE ALARM
    this._render();
    this._attachEventListeners();
  }

  // STARTING COUNTDOWN
  _startCountdown() {
    this.remainingTime = this.hours * 3600 + this.minutes * 60 + this.seconds;
    
    // CREATING INTERVAL FOR COUNTDOWN (1 SECOND)
    this.countdownInterval = setInterval(() => {
      this.remainingTime--;
      
      // WHEN 0 IS REACHED, ALARM IS ACTIVATED
      if (this.remainingTime <= 0) {
        this._stopCountdown();
        this._activateAlarm();
      }
      
      this._updateDisplay();
    }, 1000);
  }

  // STOPPING COUNTDOWN
  _stopCountdown() {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    this.remainingTime = 0;
    this.isActive = false;
  }

  // TOGGLING TIMER (START/STOP/TURN OFF ALARM)
  _toggleTimer() {
    if (this.alarmActive) {
      // TURNING OFF ACTIVE ALARM
      this._deactivateAlarm();
    } else if (this.isActive) {
      // STOPPING ACTIVE TIMER
      this._stopCountdown();
      this.isActive = false;
    } else {
      // STARTING TIMER
      if (this.hours === 0 && this.minutes === 0 && this.seconds === 0) {
        // IF TIME IS 00:00:00, LOAD DEFAULT DURATION
        this.seconds = this.defaultSeconds % 60;
        this.minutes = Math.floor((this.defaultSeconds % 3600) / 60);
        this.hours = Math.floor(this.defaultSeconds / 3600);
      }
      this.isActive = true;
      this._startCountdown();
      
      // CREATING NOTIFICATION FOR START
      if (this._hass) {
        this._hass.callService('persistent_notification', 'create', {
          message: `Timer ${this.name} started for ${this.hours}h ${this.minutes}m ${this.seconds}s`
        });
      }
    }
    
    // RE-RENDERING INTERFACE WITH NEW STATE
    this._render();
    this._attachEventListeners();
  }

  // RESETTING TIMER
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

  // ✅ ADDED METHODS FOR VISUAL EDITOR
  // This method is called by Home Assistant to create the editor
  static getConfigElement() {
    return document.createElement("flexible-timer-card-editor");
  }

  // DEFAULT CONFIGURATION FOR EDITOR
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

// VISUAL EDITOR WITH AUTOMATIC LOADING OF _ringtone AND _volume
// 
// EDITOR FUNCTIONALITY:
// 1. Shows list of available switch.*_alarm devices
// 2. Automatically loads corresponding _ringtone, _volume and _duration devices
// 3. Provides dropdown menus for ringtone and volume options
// 4. Allows manual setting of default duration
// 5. Visualizes selected configuration
//
// HOW IT WORKS:
// - User selects switch device for alarm
// - Editor automatically finds corresponding _ringtone, _volume devices
// - Loads options from select devices into dropdown menus
// - User configures settings through dropdown menus and fields

class FlexibleTimerCardEditor extends HTMLElement {
  constructor() {
    super();
    this._hass = null;
    this._config = null;
    this._deviceId = null;
  }

  // EDITOR CONFIGURATION INITIALIZATION
  setConfig(config) {
    this._config = config;
    setTimeout(() => this._render(), 0);
  }

  // CONNECTION TO HOME ASSISTANT
  set hass(hass) {
    this._hass = hass;
    if (this.isConnected) {
      this._loadAlarmSwitches();
    }
  }

  // CREATING DOM ELEMENT
  connectedCallback() {
    this._render();
  }

  // RENDERING EDITOR INTERFACE
  _render() {
    if (this.innerHTML) {
      return;
    }

    try {
      this.innerHTML = `
        <div style="padding: 16px;">
          <!-- MAIN ALARM SWITCH SELECTION -->
          <div style="margin-bottom: 16px;">
            <label style="display: block; margin-bottom: 4px; font-weight: bold;">
              Select alarm device (required):*
            </label>
            <select id="alarm-switch" style="width: 100%; padding: 8px; border: 1px solid var(--divider-color); border-radius: 4px;">
              <option value="">-- Loading alarm switches... --</option>
            </select>
            <div style="font-size: 12px; color: var(--secondary-text-color); margin-top: 4px;">
              Shows all switch devices with name containing "alarm"
            </div>
          </div>
          
          <!-- ADDITIONAL DEVICES SECTION (SHOWN AFTER SWITCH SELECTION) -->
          <div id="other-devices-section" style="display: none;">
            <!-- RINGTONE SELECTION -->
            <div style="margin-bottom: 16px;">
              <label style="display: block; margin-bottom: 4px; font-weight: bold;">
                Select sound signal (optional):
              </label>
              <select id="ringtone-select" style="width: 100%; padding: 8px; border: 1px solid var(--divider-color); border-radius: 4px;">
                <option value="">-- Loading ringtone options... --</option>
              </select>
              <div style="font-size: 12px; color: var(--secondary-text-color); margin-top: 4px;">
                List of devices for sound playback (ringtone), if not available, it means your device doesn't have this option. You'll need to configure it manually in the device configuration.
              </div>
            </div>
            
            <!-- VOLUME SELECTION -->
            <div style="margin-bottom: 16px;">
              <label style="display: block; margin-bottom: 4px; font-weight: bold;">
                Select volume level (optional):
              </label>
              <select id="volume-select" style="width: 100%; padding: 8px; border: 1px solid var(--divider-color); border-radius: 4px;">
                <option value="">-- Loading volume options... --</option>
              </select>
              <div style="font-size: 12px; color: var(--secondary-text-color); margin-top: 4px;">
                List of devices for volume control, if not available, it means your device doesn't have this option. You'll need to configure it manually in the device configuration.
              </div>
            </div>
            
            <!-- DEFAULT DURATION SETTING -->
            <div style="margin-bottom: 16px;">
              <label style="display: block; margin-bottom: 4px; font-weight: bold;">
                Set default duration (in seconds)(optional):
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
                Duration in seconds for reset (max. 86400 = 24 hours). If not set, default is 2 minutes (120 seconds).
              </div>
            </div>
          </div>
          
          <!-- VISUALIZATION OF SELECTED CONFIGURATION -->
          <div id="selected-devices" style="margin-top: 16px; padding: 12px; background: rgba(0,0,0,0.03); border-radius: 4px; display: none;">
            <h4 style="margin: 0 0 8px 0;">Configuration:</h4>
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
      console.error('Error rendering editor:', error);
    }
  }
  
  // ATTACHING EVENTS TO EDITOR ELEMENTS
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
  
  // LOADING CURRENT VALUES FROM CONFIGURATION
  _loadCurrentValues() {
    const durationInput = this.querySelector('#duration-input');
    
    if (durationInput && this._config.duration) {
      durationInput.value = this._config.duration;
    }
  }
  
  // LOADING AVAILABLE ALARM SWITCH DEVICES
  _loadAlarmSwitches() {
    if (!this._hass || !this._hass.states) {
      return;
    }

    const alarmSwitch = this.querySelector('#alarm-switch');
    if (!alarmSwitch) {
      return;
    }
    
    // FILTERING SWITCH DEVICES THAT END WITH _alarm
    const alarmSwitches = Object.keys(this._hass.states).filter(entityId => 
      entityId.startsWith('switch.') && entityId.endsWith('_alarm')
    );
    
    alarmSwitch.innerHTML = '<option value="">-- Select alarm switch --</option>';
    
    // ADDING EACH SWITCH DEVICE TO DROPDOWN MENU
    alarmSwitches.forEach(entityId => {
      const stateObj = this._hass.states[entityId];
      const friendlyName = stateObj.attributes.friendly_name || entityId;
      const option = document.createElement('option');
      option.value = entityId;
      option.textContent = `${friendlyName} (${entityId})`;
      
      // IF DEVICE IS ALREADY SELECTED IN CONFIGURATION, MARK IT
      if (entityId === this._config.signal) {
        option.selected = true;
        this._extractDeviceIdAndLoadOthers(entityId);
      }
      
      alarmSwitch.appendChild(option);
    });

    if (alarmSwitches.length === 0) {
      alarmSwitch.innerHTML = '<option value="">-- No alarm switches found --</option>';
    }
  }
  
  // HANDLING CHANGE OF SELECTED SWITCH DEVICE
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
  
  // EXTRACTING DEVICE ID FROM ENTITY ID AND LOADING RELATED DEVICES
  _extractDeviceIdAndLoadOthers(entityId) {
    const match = entityId.match(/^switch\.(.+)_alarm$/);
    if (!match) {
      this._hideOtherDevices();
      return;
    }
    
    this._deviceId = match[1];
    this._loadOtherDevices(this._deviceId);
  }
  
  // LOADING RELATED DEVICES (_ringtone, _volume, _duration)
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
    
    // SEARCHING FOR _ringtone, _volume AND _duration DEVICES WITH SAME DEVICE ID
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
    
    // LOADING RINGTONE OPTIONS
    ringtoneSelect.innerHTML = '<option value="">-- Select ringtone --</option>';
    if (ringtoneDevice) {
      const ringtoneState = this._hass.states[ringtoneDevice];
      const options = ringtoneState.attributes.options || [];
      
      // ADDING EACH OPTION TO DROPDOWN MENU
      options.forEach(option => {
        const optionElement = document.createElement('option');
        optionElement.value = option;
        optionElement.textContent = option;
        
        // IF OPTION IS ALREADY SELECTED IN CONFIGURATION, MARK IT
        if (option === this._config.ringtone) {
          optionElement.selected = true;
        }
        
        ringtoneSelect.appendChild(optionElement);
      });
    }
    
    // LOADING VOLUME OPTIONS
    volumeSelect.innerHTML = '<option value="">-- Select volume --</option>';
    if (volumeDevice) {
      const volumeState = this._hass.states[volumeDevice];
      const options = volumeState.attributes.options || [];
      
      // ADDING EACH OPTION TO DROPDOWN MENU
      options.forEach(option => {
        const optionElement = document.createElement('option');
        optionElement.value = option;
        optionElement.textContent = option;
        
        // IF OPTION IS ALREADY SELECTED IN CONFIGURATION, MARK IT
        if (option === this._config.volume) {
          optionElement.selected = true;
        }
        
        volumeSelect.appendChild(optionElement);
      });
    }
    
    // SHOWING ADDITIONAL DEVICES SECTION
    otherDevicesSection.style.display = 'block';
    this._updateSelectedDevicesDisplay();
  }
  
  // HIDING ADDITIONAL DEVICES SECTION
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
  
  // UPDATING DISPLAY OF SELECTED CONFIGURATION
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
    
    // ADDING INFORMATION FOR SELECTED ALARM
    if (selectedAlarm) {
      const alarmState = this._hass.states[selectedAlarm];
      const alarmName = alarmState?.attributes.friendly_name || selectedAlarm;
      html += `<div>🔊 <strong>Alarm:</strong> ${alarmName}</div>`;
    }
    
    // ADDING INFORMATION FOR SELECTED RINGTONE
    if (selectedRingtone) {
      html += `<div>🎵 <strong>Ringtone:</strong> ${selectedRingtone}</div>`;
    }
    
    // ADDING INFORMATION FOR SELECTED VOLUME
    if (selectedVolume) {
      html += `<div>🔈 <strong>Volume:</strong> ${selectedVolume}</div>`;
    }
    
    // ADDING INFORMATION FOR SELECTED DURATION
    if (selectedDuration) {
      html += `<div>⏱️ <strong>Duration:</strong> ${selectedDuration} seconds</div>`;
    }
    
    // SHOWING OR HIDING CONFIGURATION SECTION
    if (html) {
      selectedList.innerHTML = html;
      selectedDevicesSection.style.display = 'block';
    } else {
      selectedDevicesSection.style.display = 'none';
    }
  }
  
  // UPDATING CONFIGURATION WHEN VALUES CHANGE
  _updateConfig() {
    const alarmSwitch = this.querySelector('#alarm-switch');
    const ringtoneSelect = this.querySelector('#ringtone-select');
    const volumeSelect = this.querySelector('#volume-select');
    const durationInput = this.querySelector('#duration-input');
    
    if (!alarmSwitch) return;

    // CREATING NEW CONFIGURATION WITH CURRENT VALUES
    const newConfig = {
      ...this._config,
      signal: alarmSwitch.value || null,
      ringtone: ringtoneSelect ? (ringtoneSelect.value || null) : null,
      volume: volumeSelect ? (volumeSelect.value || null) : null,
      duration: durationInput ? (durationInput.value || null) : null
    };
    
    this._updateSelectedDevicesDisplay();
    
    // SENDING CONFIGURATION CHANGE EVENT
    const event = new Event('config-changed', {
      bubbles: true,
      composed: true
    });
    event.detail = { config: newConfig };
    this.dispatchEvent(event);
  }
}

// ✅ REGISTERING CARD AND EDITOR IN SYSTEM
customElements.define("flexible-timer-card", FlexibleTimerCard);
customElements.define("flexible-timer-card-editor", FlexibleTimerCardEditor);

// GLOBAL CONFIGURATION FOR LOVELACE
// This allows Home Assistant to recognize the card as valid
window.customCards = window.customCards || [];
window.customCards.push({
  type: 'flexible-timer-card',
  name: 'Flexible Timer Card',
  description: 'Custom countdown timer card',
  preview: true,
  documentationURL: 'https://pasevsu.github.io/',
  configurable: true
});

// SUCCESS LOADING MESSAGE IN CONSOLE
console.info(
  '%c FLEXIBLE TIMER CARD %c 1.0.0 - Loaded Successfully',
  'color: white; background: #4CAF50; font-weight: bold; padding: 4px 8px;',
  'color: #4CAF50; background: white; font-weight: bold; padding: 4px 8px;'
);