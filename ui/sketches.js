// Known-good Arduino sketches (Uno, Nano). A plain request gets one at once; a special request gives them to the brain as an example.
// k: words that must be there (one of each group). also: other words that still mean the same sketch. pin: the constant a spoken pin number changes.
window.Sketch = (() => {
const L = [
{ n: 'LED fade', k: [/\bfad(?:e|ing)|\bbreath/], also: 'fade fading breathing breathe led light brightness smooth pwm in out slowly', pin: 'LED_PIN', c: `// Fades an LED in and out. Use a PWM pin: 3, 5, 6, 9, 10 or 11.
const int LED_PIN = 9;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  for (int level = 0; level <= 255; level++) {
    analogWrite(LED_PIN, level);
    delay(8);
  }
  for (int level = 255; level >= 0; level--) {
    analogWrite(LED_PIN, level);
    delay(8);
  }
}` },
{ n: 'traffic light', k: [/\btraffic/], also: 'traffic light lights signal signals red yellow green led leds', c: `// Traffic light: red, green, yellow.
const int RED_PIN = 8;
const int YELLOW_PIN = 9;
const int GREEN_PIN = 10;

void show(bool red, bool yellow, bool green, unsigned long ms) {
  digitalWrite(RED_PIN, red);
  digitalWrite(YELLOW_PIN, yellow);
  digitalWrite(GREEN_PIN, green);
  delay(ms);
}

void setup() {
  pinMode(RED_PIN, OUTPUT);
  pinMode(YELLOW_PIN, OUTPUT);
  pinMode(GREEN_PIN, OUTPUT);
}

void loop() {
  show(true, false, false, 5000);
  show(false, false, true, 5000);
  show(false, true, false, 2000);
}` },
{ n: 'button and LED', k: [/\bbutton|\bswitch\b/], also: 'button push pushbutton switch led light press pressed toggle turn on off when control', c: `// Each press of the button turns the LED on or off. Button between pin 2 and GND.
const int BUTTON_PIN = 2;
const int LED_PIN = 13;

bool ledOn = false;
int lastReading = HIGH;
int buttonState = HIGH;
unsigned long changedAt = 0;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  int reading = digitalRead(BUTTON_PIN);
  if (reading != lastReading) {
    changedAt = millis();
    lastReading = reading;
  }
  if (millis() - changedAt > 40 && reading != buttonState) {
    buttonState = reading;
    if (buttonState == LOW) {
      ledOn = !ledOn;
      digitalWrite(LED_PIN, ledOn);
    }
  }
}` },
{ n: 'servo sweep', k: [/\bservo/], also: 'servo motor sweep sweeping move rotate turn from to 0 180 degrees degree back forth sg90 mg995 control', pin: 'SERVO_PIN', c: `// Sweeps a servo from 0 to 180 degrees and back.
// Orange wire to the pin, red to 5V, brown to GND. Big servos need their own 5V supply with GND joined.
#include <Servo.h>

const int SERVO_PIN = 9;
Servo servo;

void setup() {
  servo.attach(SERVO_PIN);
}

void loop() {
  for (int angle = 0; angle <= 180; angle++) {
    servo.write(angle);
    delay(15);
  }
  for (int angle = 180; angle >= 0; angle--) {
    servo.write(angle);
    delay(15);
  }
}` },
{ n: 'servo with a potentiometer', k: [/\bservo/, /\bpot(?:entiometer)?\b|\bknob/], also: 'servo motor potentiometer pot knob control turn move with using', c: `// A potentiometer turns the servo. Potentiometer middle leg to A0, outer legs to 5V and GND.
#include <Servo.h>

const int POT_PIN = A0;
const int SERVO_PIN = 9;
Servo servo;

void setup() {
  servo.attach(SERVO_PIN);
}

void loop() {
  int value = analogRead(POT_PIN);
  int angle = map(value, 0, 1023, 0, 180);
  servo.write(angle);
  delay(15);
}` },
{ n: 'ultrasonic distance', k: [/\bultra ?sonic|\bdistance|\bhc ?sr ?0?4/], also: 'ultrasonic ultra sonic distance sensor hc sr04 hcsr04 measure measuring read print serial monitor cm centimeters show', c: `// Measures distance with an HC-SR04. TRIG to pin 9, ECHO to pin 10, VCC to 5V, GND to GND.
const int TRIG_PIN = 9;
const int ECHO_PIN = 10;

float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  unsigned long time = pulseIn(ECHO_PIN, HIGH, 30000);
  if (time == 0) return -1;
  return time * 0.0343 / 2;
}

void setup() {
  Serial.begin(9600);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
}

void loop() {
  float distance = readDistanceCm();
  if (distance < 0) {
    Serial.println("Nothing in range");
  } else {
    Serial.print("Distance: ");
    Serial.print(distance);
    Serial.println(" cm");
  }
  delay(200);
}` },
{ n: 'obstacle avoiding robot', k: [/\bobstacle/], also: 'obstacle avoiding avoidance avoid avoider robot car ultrasonic sensor motor motors l298n driver', c: `// Obstacle avoiding robot: L298N motor driver and HC-SR04 sensor.
// ENA 5, IN1 7, IN2 8 is the left motor. ENB 6, IN3 11, IN4 12 is the right motor. TRIG 9, ECHO 10.
const int ENA = 5, IN1 = 7, IN2 = 8;
const int ENB = 6, IN3 = 11, IN4 = 12;
const int TRIG_PIN = 9, ECHO_PIN = 10;
const int SPEED = 160;
const float SAFE_CM = 25;

void drive(int left, int right) {
  digitalWrite(IN1, left > 0);
  digitalWrite(IN2, left < 0);
  digitalWrite(IN3, right > 0);
  digitalWrite(IN4, right < 0);
  analogWrite(ENA, abs(left));
  analogWrite(ENB, abs(right));
}

float readDistanceCm() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  unsigned long time = pulseIn(ECHO_PIN, HIGH, 30000);
  if (time == 0) return 400;
  return time * 0.0343 / 2;
}

void setup() {
  int outputs[] = {ENA, IN1, IN2, ENB, IN3, IN4, TRIG_PIN};
  for (int pin : outputs) pinMode(pin, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
}

void loop() {
  if (readDistanceCm() > SAFE_CM) {
    drive(SPEED, SPEED);
  } else {
    drive(0, 0);
    delay(200);
    drive(-SPEED, -SPEED);
    delay(400);
    drive(SPEED, -SPEED);
    delay(400);
    drive(0, 0);
    delay(100);
  }
  delay(40);
}` },
{ n: 'line follower', k: [/\bline ?follow/], also: 'line follower following linefollower robot car ir sensor sensors two 2 motor motors l298n driver black', c: `// Line follower: two IR sensors and an L298N motor driver. The sensors sit on both sides of a black line.
// Most IR modules give HIGH on black. If yours is the other way round, change ON_LINE to LOW.
const int LEFT_SENSOR = 2, RIGHT_SENSOR = 3;
const int ENA = 5, IN1 = 7, IN2 = 8;
const int ENB = 6, IN3 = 11, IN4 = 12;
const int SPEED = 130;
const int ON_LINE = HIGH;

void drive(int left, int right) {
  digitalWrite(IN1, left > 0);
  digitalWrite(IN2, left < 0);
  digitalWrite(IN3, right > 0);
  digitalWrite(IN4, right < 0);
  analogWrite(ENA, abs(left));
  analogWrite(ENB, abs(right));
}

void setup() {
  int outputs[] = {ENA, IN1, IN2, ENB, IN3, IN4};
  for (int pin : outputs) pinMode(pin, OUTPUT);
  pinMode(LEFT_SENSOR, INPUT);
  pinMode(RIGHT_SENSOR, INPUT);
}

void loop() {
  bool left = digitalRead(LEFT_SENSOR) == ON_LINE;
  bool right = digitalRead(RIGHT_SENSOR) == ON_LINE;
  if (left && right) drive(0, 0);
  else if (left) drive(0, SPEED);
  else if (right) drive(SPEED, 0);
  else drive(SPEED, SPEED);
}` },
{ n: 'DC motor with L298N', k: [/\bdc motor|\bmotor driver|\bl298/], also: 'dc motor motors driver l298n l298 control forward backward reverse speed run spin direction', c: `// Runs a DC motor forward, stops, then runs it backward. L298N: ENA to 5, IN1 to 7, IN2 to 8. Join all GNDs.
const int ENA = 5;
const int IN1 = 7;
const int IN2 = 8;

void motor(int speed) {
  digitalWrite(IN1, speed > 0);
  digitalWrite(IN2, speed < 0);
  analogWrite(ENA, abs(speed));
}

void setup() {
  pinMode(ENA, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
}

void loop() {
  motor(200);
  delay(2000);
  motor(0);
  delay(1000);
  motor(-200);
  delay(2000);
  motor(0);
  delay(1000);
}` },
{ n: 'stepper motor', k: [/\bstepper/], also: 'stepper motor 28byj 48 uln2003 rotate turn one revolution control step', c: `// Turns a 28BYJ-48 stepper one round each way. ULN2003 board: IN1 to 8, IN2 to 9, IN3 to 10, IN4 to 11.
#include <Stepper.h>

const int STEPS_PER_TURN = 2048;
Stepper stepper(STEPS_PER_TURN, 8, 10, 9, 11);

void setup() {
  stepper.setSpeed(10);
}

void loop() {
  stepper.step(STEPS_PER_TURN);
  delay(1000);
  stepper.step(-STEPS_PER_TURN);
  delay(1000);
}` },
{ n: 'IR sensor', k: [/\b(?:ir|infrared|i r)\b/], also: 'ir infrared sensor object detect detection detecting led read obstacle module', pin: 'SENSOR_PIN', c: `// IR sensor module: the LED turns on when something is in front of it. OUT to pin 2.
// Most modules give LOW when they see an object.
const int SENSOR_PIN = 2;
const int LED_PIN = 13;

void setup() {
  Serial.begin(9600);
  pinMode(SENSOR_PIN, INPUT);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  bool found = digitalRead(SENSOR_PIN) == LOW;
  digitalWrite(LED_PIN, found);
  Serial.println(found ? "Object" : "Nothing");
  delay(100);
}` },
{ n: 'automatic night light', k: [/\bldr\b|\blight sensor|\bnight (?:light|lamp)|\bphoto ?resistor/], also: 'ldr light sensor night lamp automatic dark led photoresistor street turn on when', c: `// Night light: the LED turns on in the dark. LDR from 5V to A0, 10k resistor from A0 to GND.
const int LDR_PIN = A0;
const int LED_PIN = 13;
const int DARK = 400;

void setup() {
  Serial.begin(9600);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  int light = analogRead(LDR_PIN);
  Serial.println(light);
  digitalWrite(LED_PIN, light < DARK);
  delay(200);
}` },
{ n: 'temperature and humidity', k: [/\bdht|\bhumidity|\btemperature/], also: 'dht dht11 dht22 temperature humidity sensor read print serial monitor show measure', c: `// Reads a DHT11. DATA to pin 2. Needs the library "DHT sensor library" by Adafruit (Library Manager).
#include <DHT.h>

const int DHT_PIN = 2;
DHT dht(DHT_PIN, DHT11);

void setup() {
  Serial.begin(9600);
  dht.begin();
}

void loop() {
  delay(2000);
  float humidity = dht.readHumidity();
  float temperature = dht.readTemperature();
  if (isnan(humidity) || isnan(temperature)) {
    Serial.println("Sensor not found. Check the wires.");
    return;
  }
  Serial.print("Temperature: ");
  Serial.print(temperature);
  Serial.print(" C, humidity: ");
  Serial.print(humidity);
  Serial.println(" %");
}` },
{ n: 'potentiometer reading', k: [/\bpot(?:entiometer)?\b|\banalog/], also: 'potentiometer pot analog analogue read value print serial monitor knob input sensor', c: `// Prints the position of a potentiometer. Middle leg to A0, outer legs to 5V and GND.
const int POT_PIN = A0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(POT_PIN);
  float volts = value * 5.0 / 1023.0;
  Serial.print(value);
  Serial.print("  ");
  Serial.print(volts);
  Serial.println(" V");
  delay(200);
}` },
{ n: 'buzzer', k: [/\bbuzzer|\bbeep/], also: 'buzzer beep beeping sound alarm tone play piezo', pin: 'BUZZER_PIN', c: `// Beeps a passive buzzer twice a second. Plus to the pin, minus to GND.
const int BUZZER_PIN = 8;

void setup() {
  pinMode(BUZZER_PIN, OUTPUT);
}

void loop() {
  tone(BUZZER_PIN, 1000);
  delay(200);
  noTone(BUZZER_PIN);
  delay(300);
}` },
{ n: 'Bluetooth control', k: [/\bbluetooth|\bhc ?0?5\b/], also: 'bluetooth hc 05 hc05 module control led phone turn on off from', c: `// Turns an LED on and off from a phone. HC-05: TXD to pin 10, RXD to pin 11 through a voltage divider (1k and 2k).
// Send 1 for on and 0 for off from any Bluetooth terminal app.
#include <SoftwareSerial.h>

SoftwareSerial bluetooth(10, 11);
const int LED_PIN = 13;

void setup() {
  bluetooth.begin(9600);
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  if (bluetooth.available()) {
    char command = bluetooth.read();
    if (command == '1') {
      digitalWrite(LED_PIN, HIGH);
      bluetooth.println("LED on");
    }
    if (command == '0') {
      digitalWrite(LED_PIN, LOW);
      bluetooth.println("LED off");
    }
  }
}` },
{ n: 'LCD text', k: [/\blcd\b/], also: 'lcd display 16x2 16 2 i2c hello world text show print screen', c: `// Shows text on a 16x2 LCD with an I2C board. SDA to A4, SCL to A5.
// Needs the library "LiquidCrystal I2C". If nothing shows, try the address 0x3F.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Hello, world!");
}

void loop() {
  lcd.setCursor(0, 1);
  lcd.print(millis() / 1000);
  lcd.print(" seconds");
  delay(200);
}` },
{ n: 'serial hello', k: [/\bhello\b|\bserial/], also: 'hello world serial monitor print message text', c: `// Prints a line in the Serial Monitor every second. Set the monitor to 9600 baud.
void setup() {
  Serial.begin(9600);
}

void loop() {
  Serial.println("Hello, world!");
  delay(1000);
}` },
{ n: 'LED blink', k: [/\bblink|\bflash|\bled\b/], also: 'blink blinking flash flashing led light lamp built builtin inbuilt second seconds every on off simple basic first', pin: 'LED_PIN', c: `// Blinks an LED. Long leg to the pin through a 220 ohm resistor, short leg to GND.
const int LED_PIN = 13;
const unsigned long WAIT_MS = 1000;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay(WAIT_MS);
  digitalWrite(LED_PIN, LOW);
  delay(WAIT_MS);
}` }];
const PLAIN = new Set('write make create give me generate a an the code coding program sketch for to in on into of and with using use my it its that which will can could you please hey cube arduino uno nano ide id board some new simple basic one project robot sensor module pin number digital put type there here open then app sketchbook example working connected attached'.split(' '));
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, half: .5 };
function near(t) { const s = t.toLowerCase().replace(/[^a-z0-9. ]/g, ' '); return L.map((x, i) => ({ x, i, s: x.k.every(r => r.test(s)) ? x.k.length * 10 + s.split(/\s+/).filter(w => w && x.also.split(' ').includes(w)).length : 0 })).filter(a => a.s).sort((a, b) => b.s - a.s || a.i - b.i).map(a => a.x); }
// The sketch when the request is a plain one, else null
function find(t) {
  const x = near(t)[0]; if (!x) return null; let s = ' ' + t.toLowerCase().replace(/[^a-z0-9. ]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ') + ' ', c = x.c, m;
  const val = v => NUM[v] || +v;
  if (m = s.match(/ (?:pin|number)(?: number)? (\w+) /)) { const p = val(m[1]); if (!x.pin || !Number.isInteger(p) || p < 2 || p > 13) return null; if (x.n === 'LED fade' && ![3, 5, 6, 9, 10, 11].includes(p)) return null; c = c.replace(new RegExp('(' + x.pin + ' = )\\d+'), '$1' + p); s = s.replace(m[0], ' '); }
  if (x.n === 'LED blink' && (m = s.match(/ (?:every |for |each )?(\S+)(?: a)? (seconds?|milliseconds?|ms) /))) { const v = /^(?:every|each|a|per|one)$/.test(m[1]) ? 1 : val(m[1]); if (!v) return null; c = c.replace(/WAIT_MS = \d+/, 'WAIT_MS = ' + Math.round(v * (m[2][0] === 'm' ? 1 : 1000))); s = s.replace(m[0], ' '); }
  const known = new Set(x.also.split(' ')); if (s.trim().split(' ').some(w => w && !PLAIN.has(w) && !known.has(w))) return null;
  return { name: x.n, code: c };
}
return { find, near: t => near(t).slice(0, 1).map(x => x.c), all: L };
})();
