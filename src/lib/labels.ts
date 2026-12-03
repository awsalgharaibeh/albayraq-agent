// Arabic / English names for robot types, part roles and stores.
// Shared by the agent (Arabic messages) and the web interface.

import type { RobotType } from '../types.ts';

export const ROBOT_LABELS: Record<RobotType, { ar: string; en: string }> = {
  line_follower: { ar: 'روبوت متتبع خط', en: 'Line follower' },
  obstacle_avoider: { ar: 'روبوت متجنب العوائق', en: 'Obstacle avoider' },
  rc_car: { ar: 'سيارة تحكم من التلفون', en: 'Phone-controlled car' },
  rover: { ar: 'روفر استكشاف', en: 'Rover' },
  robot_arm: { ar: 'ذراع روبوتية', en: 'Robotic arm' },
  balancing_bot: { ar: 'روبوت متوازن', en: 'Balancing robot' },
  drone: { ar: 'درون', en: 'Drone' },
  sumo_robot: { ar: 'روبوت سومو', en: 'Sumo robot' },
  robot_fight: { ar: 'روبوت قتال', en: 'Combat robot' },
  maze_solver: { ar: 'روبوت حل المتاهة', en: 'Maze solver' },
  soccer_bot: { ar: 'روبوت كرة قدم', en: 'Soccer robot' },
  hexapod: { ar: 'روبوت سداسي الأرجل', en: 'Hexapod' },
  quadruped: { ar: 'روبوت رباعي الأرجل', en: 'Quadruped' },
  underwater_rov: { ar: 'روبوت تحت الماء', en: 'Underwater ROV' },
  camera_tracker: { ar: 'روبوت تتبع بالكاميرا', en: 'Camera tracker' },
  delivery_robot: { ar: 'روبوت توصيل', en: 'Delivery robot' },
  fire_fighter: { ar: 'روبوت إطفاء', en: 'Fire-fighting robot' },
  solar_bot: { ar: 'روبوت بالطاقة الشمسية', en: 'Solar robot' },
  humanoid: { ar: 'روبوت بشري', en: 'Humanoid' },
  custom: { ar: 'روبوت مخصص', en: 'Custom robot' },
};

export const ROLE_LABELS: Record<string, { ar: string; en: string }> = {
  controller: { ar: 'المتحكم', en: 'Controller' },
  motor_driver: { ar: 'درايفر المواتير', en: 'Motor driver' },
  drive_motor: { ar: 'المواتير', en: 'Drive motors' },
  line_sensor: { ar: 'حساس الخط', en: 'Line sensor' },
  distance_sensor: { ar: 'حساس المسافة', en: 'Distance sensor' },
  wall_sensor: { ar: 'حساسات الجدران', en: 'Wall sensors' },
  flame_sensor: { ar: 'حساس اللهب', en: 'Flame sensor' },
  imu: { ar: 'حساس الحركة (IMU)', en: 'IMU' },
  camera: { ar: 'الكاميرا', en: 'Camera' },
  lidar: { ar: 'ليدار', en: 'LiDAR' },
  encoders: { ar: 'الإنكودر', en: 'Encoders' },
  battery: { ar: 'البطارية', en: 'Battery' },
  regulator: { ar: 'منظم الجهد', en: 'Regulator' },
  chassis: { ar: 'الهيكل', en: 'Chassis' },
  frame_kit: { ar: 'الفريم', en: 'Frame kit' },
  servo: { ar: 'السيرفو', en: 'Servo' },
  servo_driver: { ar: 'متحكم السيرفو', en: 'Servo driver' },
  gripper: { ar: 'الماسكة', en: 'Gripper' },
  telemetry: { ar: 'البلوتوث / الاتصال', en: 'Bluetooth / link' },
  radio: { ar: 'جهاز اللاسلكي', en: 'Radio' },
  flight_controller: { ar: 'متحكم الطيران', en: 'Flight controller' },
  esc: { ar: 'متحكم السرعة (ESC)', en: 'ESC' },
  flight_esc: { ar: 'متحكم السرعة (ESC)', en: 'ESC' },
  props: { ar: 'المراوح', en: 'Propellers' },
  weapon: { ar: 'السلاح / الواجهة', en: 'Weapon / blade' },
  weapon_esc: { ar: 'ESC السلاح', en: 'Weapon ESC' },
  armor: { ar: 'الدرع', en: 'Armor' },
  thruster: { ar: 'الدافع', en: 'Thruster' },
  solar_panel: { ar: 'اللوح الشمسي', en: 'Solar panel' },
  cargo: { ar: 'صندوق الحمولة', en: 'Cargo bay' },
  pump: { ar: 'المضخة', en: 'Pump' },
  kicker: { ar: 'الراكل', en: 'Kicker' },
  dribbler: { ar: 'الدريبلر', en: 'Dribbler' },
};

export function roleLabel(role: string, lang: 'ar' | 'en'): string {
  return ROLE_LABELS[role]?.[lang] ?? role.replace(/_/g, ' ');
}

export function robotLabel(type: string | null | undefined, lang: 'ar' | 'en'): string {
  if (!type) return '';
  return ROBOT_LABELS[type as RobotType]?.[lang] ?? type.replace(/_/g, ' ');
}
