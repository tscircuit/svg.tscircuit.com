import { datasheet as ds } from "tscircuit"

export default () => (
  <ds.document part="GAIN2" title="Amplifier" revision="A" date="2026-12-21">
    <ds.page>
      <ds.p>
        See <ds.ref to="curve" />.
      </ds.p>
      <ds.schematic alt="A resistor between the input and ground">
        <resistor name="R1" resistance="10k" />
        <trace from="R1.pin1" to="net.VIN" />
        <trace from="R1.pin2" to="net.GND" />
      </ds.schematic>
    </ds.page>
    <ds.page>
      <ds.section name="curve" title="Transfer function">
        <ds.p>Output doubles</ds.p>
      </ds.section>
    </ds.page>
  </ds.document>
)
