import { handleAction } from '../notify';
import { buildWidget } from './refresh';

/** Headless task for every Nudge widget event (runs even when the app is closed). */
export async function widgetTaskHandler({ widgetInfo, widgetAction, clickAction, clickActionData, renderWidget }) {
  try {
    switch (widgetAction) {
      case 'WIDGET_ADDED':
      case 'WIDGET_UPDATE':
      case 'WIDGET_RESIZED': {
        const tree = await buildWidget(widgetInfo.widgetName);
        if (tree) renderWidget(tree);
        return;
      }
      case 'WIDGET_CLICK':
        if (clickAction === 'COMPLETE' && typeof clickActionData?.key === 'string') {
          // Same path as the notification "Done" button: completes this occurrence, cancels its nags,
          // and redraws every widget (handleAction calls refreshWidgets).
          await handleAction('done', clickActionData.key);
        }
        // OPEN_URI / OPEN_APP are handled natively by the library.
        return;
      default:
    }
  } catch (e) {
    console.warn('widget task failed', e);
  }
}
