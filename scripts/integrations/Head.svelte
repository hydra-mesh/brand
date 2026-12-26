<script>
  import { onMount } from "svelte";
  let { attach } = $props();
  let host;
  onMount(() => attach(host, "loom"));
</script>

<div bind:this={host}></div>
