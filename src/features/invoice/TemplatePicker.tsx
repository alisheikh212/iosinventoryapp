import { useMemo, useRef, useState } from 'react'
import {
  Dimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'
import { WebView } from 'react-native-webview'
import { renderInvoiceHtml, TEMPLATES, type TemplateId } from '@/invoice/templates'
import type { InvoiceViewModel } from '@/invoice/viewModel'
import { makeStyles } from '@/ui/makeStyles'
import { fontSize, fontWeight, MIN_TOUCH_TARGET, radius, spacing } from '@/ui/tokens'

/**
 * Template carousel — swipe through the designs, tap to keep one.
 *
 * Every page renders the user's *own* invoice, using the same HTML that becomes
 * the PDF. Nobody can choose a design from a thumbnail of someone else's
 * dummy data (docs/PRD.md §5), and a preview built from a separate set of React
 * Native views would eventually disagree with the file the customer receives —
 * which is the one failure this screen exists to prevent.
 */

/** A4 is 1:√2. The pane shows a page-shaped sheet; the ratio is what must hold. */
const A4_RATIO = 297 / 210

type Props = {
  viewModel: InvoiceViewModel
  selectedId: string
  onSelect: (id: TemplateId) => void
}

export function TemplatePicker({ viewModel, selectedId, onSelect }: Props) {
  const styles = useStyles()
  const [pageWidth, setPageWidth] = useState(() => Dimensions.get('window').width - spacing.xl * 2)
  const [index, setIndex] = useState(() => {
    const found = TEMPLATES.findIndex((template) => template.id === selectedId)
    return found === -1 ? 0 : found
  })
  const scroller = useRef<ScrollView>(null)

  // Rendering five full invoices is not free, and the view model only changes
  // when the invoice does.
  const pages = useMemo(
    () =>
      TEMPLATES.map((template) => ({
        ...template,
        html: renderInvoiceHtml(viewModel, template.id),
      })),
    [viewModel],
  )

  const onMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const width = event.nativeEvent.layoutMeasurement.width
    if (width === 0) return
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width))
  }

  const current = pages[index] ?? pages[0]
  const isSelected = current.id === selectedId

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        contentOffset={{ x: index * pageWidth, y: 0 }}
        onLayout={(event) => setPageWidth(event.nativeEvent.layout.width)}
        style={styles.scroller}
      >
        {pages.map((page) => (
          <View key={page.id} style={[styles.page, { width: pageWidth }]}>
            <View
              style={[
                styles.paper,
                { height: pageWidth * A4_RATIO },
                page.id === selectedId && styles.paperSelected,
              ]}
            >
              <WebView
                originWhitelist={['about:blank']}
                source={{ html: page.html }}
                // The preview is a picture of a document, not a browser: no
                // taps, no scrolling, no way to navigate anywhere from it.
                scrollEnabled={false}
                pointerEvents="none"
                javaScriptEnabled={false}
                automaticallyAdjustContentInsets={false}
                style={styles.web}
              />
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.dots}>
        {pages.map((page, dotIndex) => (
          <View
            key={page.id}
            style={[styles.dot, dotIndex === index && styles.dotActive]}
          />
        ))}
      </View>

      <View style={styles.caption}>
        <Text style={styles.name}>{current.name}</Text>
        <Text style={styles.description}>{current.description}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        disabled={isSelected}
        onPress={() => onSelect(current.id)}
        style={({ pressed }) => [
          styles.choose,
          isSelected && styles.chooseSelected,
          pressed && !isSelected && styles.choosePressed,
        ]}
      >
        <Text style={[styles.chooseLabel, isSelected && styles.chooseLabelSelected]}>
          {isSelected ? `Using ${current.name}` : `Use ${current.name}`}
        </Text>
      </Pressable>
    </View>
  )
}

const useStyles = makeStyles((colors) => ({
  container: { gap: spacing.md },
  scroller: { marginHorizontal: -spacing.xl },
  page: { paddingHorizontal: spacing.xl },

  paper: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  paperSelected: { borderColor: colors.accent },
  web: { flex: 1, backgroundColor: '#FFFFFF' },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.accent },

  caption: { alignItems: 'center', gap: spacing.xs },
  name: { fontSize: fontSize.bodyLarge, fontWeight: fontWeight.bold, color: colors.text },
  description: { fontSize: fontSize.body, color: colors.textMuted },

  choose: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  choosePressed: { opacity: 0.7 },
  chooseSelected: { borderColor: colors.border, backgroundColor: colors.surface },
  chooseLabel: { fontSize: fontSize.body, fontWeight: fontWeight.bold, color: colors.accent },
  chooseLabelSelected: { color: colors.textMuted },
}))
