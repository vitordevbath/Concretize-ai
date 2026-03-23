import { whatsappCloudService } from '../../services/whatsappCloudService.js';

export function initWhatsApp(mainWindow) {
  whatsappCloudService.start(mainWindow);
  return whatsappCloudService;
}
