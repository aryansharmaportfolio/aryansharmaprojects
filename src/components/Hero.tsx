import { useRef, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Rocket, ChevronDown } from "lucide-react";
import { VERTEX_SHADER, FRAGMENT_SHADER } from "@/lib/shaders";

const Hero = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // STATE
  const [isLoaded, setIsLoaded] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  // CONFIGURATION
  const frameCount = 136; 
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const requestRef = useRef<number | null>(null);
  const redrawRef = useRef<() => void>(() => {});

  // WEBGL REFS
  const glRef = useRef<WebGLRenderingContext | null>(null);
  const programRef = useRef<WebGLProgram | null>(null);
  const textureRef = useRef<WebGLTexture | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  // --- NEW: LOCK SCROLL WHILE LOADING ---
  // This ensures the scrollbar is hidden/disabled until the initial load is complete
  useEffect(() => {
    if (!isLoaded) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    // Cleanup ensures we don't leave the site locked if component unmounts
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isLoaded]);

  // Show the first usable frame, then fill the sequence with a bounded queue.
  // A slow/missing later frame must never hold the entire portfolio hostage.
  useEffect(() => {
    let cancelled = false;
    let nextFrame = 1;
    const activeImages = new Set<HTMLImageElement>();
    imagesRef.current = new Array(frameCount);
    const releaseLoading = () => {
      if (!cancelled) setIsLoaded(true);
    };
    const loadingDeadline = window.setTimeout(releaseLoading, 4000);

    const loadFrame = (index: number, done: () => void) => {
      const img = new Image();
      activeImages.add(img);
      img.decoding = "async";
      img.fetchPriority = index === 0 ? "high" : "low";
      const finish = (success: boolean) => {
        activeImages.delete(img);
        img.onload = null;
        img.onerror = null;
        if (cancelled) return;
        if (success) {
          imagesRef.current[index] = img;
          releaseLoading();
          window.clearTimeout(loadingDeadline);
          redrawRef.current();
        }
        done();
      };
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = `/hero-frames/ezgif-frame-${(index + 1).toString().padStart(3, "0")}.jpg`;
    };
    const loadNext = () => {
      if (cancelled || nextFrame >= frameCount) return;
      loadFrame(nextFrame++, loadNext);
    };
    // Give the opening frame exclusive priority before starting four workers.
    loadFrame(0, () => {
      for (let worker = 0; worker < 4; worker++) loadNext();
    });
    return () => {
      cancelled = true;
      window.clearTimeout(loadingDeadline);
      activeImages.forEach(img => {
        img.onload = null;
        img.onerror = null;
        img.removeAttribute("src");
      });
      redrawRef.current = () => {};
    };
  }, []);

  // 2. INITIALIZE WEBGL (The Engine)
  useEffect(() => {
    if (!canvasRef.current) return;

    const gl = canvasRef.current.getContext("webgl");
    if (!gl) {
        console.error("WebGL not supported");
        return;
    }
    glRef.current = gl;

    // Compile Shaders
    const createShader = (gl: WebGLRenderingContext, type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error("Shader compile error:", gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vert = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const frag = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vert || !frag) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    gl.useProgram(program);
    programRef.current = program;

    // Create Full Screen Quad (2 Triangles)
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const positionLocation = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    // Create Texture Container
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    // Set texture parameters for smooth scaling (Linear)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    textureRef.current = texture;

    return () => {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      glRef.current = null;
      programRef.current = null;
      textureRef.current = null;
    };

  }, []); // Run once on mount

  // 3. THE RENDER LOOP
  useEffect(() => {
    if (!isLoaded || !glRef.current || !programRef.current || !textureRef.current) return;

    const gl = glRef.current;
    const program = programRef.current;
    
    // Cache uniform locations to save CPU cycles
    const uScrollLoc = gl.getUniformLocation(program, "uScroll");
    const uTimeLoc = gl.getUniformLocation(program, "uTime");
    const uResolutionLoc = gl.getUniformLocation(program, "uResolution");

    let uploadedImage: HTMLImageElement | undefined;
    const render = () => {
      requestRef.current = null;
      const container = containerRef.current;
      if (!container) return;

      // Scroll Math
      const scrollableDistance = container.scrollHeight - window.innerHeight;
      const rawProgress = window.scrollY / scrollableDistance;
      const progress = Math.min(Math.max(rawProgress, 0), 1);
      setScrollProgress(progress);

      // --- OPTIMIZATION: Heavy Culling ---
      if (rawProgress > 1.2) return;

      // 1. Get Current Image Frame
      if (imagesRef.current.length > 0) {
        const frameIndex = Math.min(
          frameCount - 1,
          Math.floor(progress * (frameCount - 1))
        );
        // Use the nearest available frame while the rest download (never blank).
        let img = imagesRef.current[frameIndex];
        if (!img) {
          for (let offset = 1; offset < frameCount; offset++) {
            img = imagesRef.current[frameIndex - offset] || imagesRef.current[frameIndex + offset];
            if (img) break;
          }
        }

        if (img && img.complete && img.naturalWidth > 0) {
           // 2. RESIZE CANVAS
           if (canvasRef.current) {
             const displayWidth = window.innerWidth;
             const displayHeight = window.innerHeight;
             if (canvasRef.current.width !== displayWidth || canvasRef.current.height !== displayHeight) {
                canvasRef.current.width = displayWidth;
                canvasRef.current.height = displayHeight;
                gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
             }
           }

           // 3. UPLOAD TEXTURE TO GPU
           if (uploadedImage !== img) {
             gl.bindTexture(gl.TEXTURE_2D, textureRef.current);
             gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
             uploadedImage = img;
           }
           canvasRef.current?.setAttribute("data-frame", String(imagesRef.current.indexOf(img)));

           // 4. UPDATE UNIFORMS
           gl.uniform1f(uScrollLoc, progress);
           gl.uniform1f(uTimeLoc, (Date.now() - startTimeRef.current) / 1000.0);
           gl.uniform2f(uResolutionLoc, gl.drawingBufferWidth, gl.drawingBufferHeight);

           // 5. DRAW
           gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      }
    };

    // No perpetual React updates or repeated GPU uploads while standing still.
    const scheduleRender = () => {
      if (requestRef.current === null) requestRef.current = requestAnimationFrame(render);
    };
    redrawRef.current = scheduleRender;
    window.addEventListener("scroll", scheduleRender, { passive: true });
    window.addEventListener("resize", scheduleRender);
    scheduleRender();
    return () => {
      window.removeEventListener("scroll", scheduleRender);
      window.removeEventListener("resize", scheduleRender);
      redrawRef.current = () => {};
      if (requestRef.current !== null) cancelAnimationFrame(requestRef.current);
      requestRef.current = null;
    };
  }, [isLoaded]);

  // CSS Transforms for Title
  const textOpacity = Math.max(0, 1 - scrollProgress * 3);

  return (
    <div className="relative w-full">
      {/* SCROLL SPACER */}
      <div ref={containerRef} className="h-[300vh] w-full pointer-events-none" />

      {/* FIXED LAYER - Added bottom padding to prevent grey bar glitch */}
      <div className="fixed top-0 left-0 w-full h-[100dvh] z-0 overflow-hidden bg-[#2b2b2b]">
        
        {/* Loading Overlay */}
        <div
          data-testid="hero-loader"
          data-state={isLoaded ? "ready" : "loading"}
          className={cn(
            "absolute inset-0 z-50 flex flex-col items-center justify-center bg-background transition-opacity duration-1000",
            isLoaded ? "opacity-0 pointer-events-none" : "opacity-100"
          )}
        >
            <div className="relative flex flex-col items-center">
              <div className="relative flex items-center justify-center w-24 h-24 mb-8">
                 <div className="absolute inset-0 bg-white/10 rounded-full blur-xl animate-pulse" />
                 <div className="relative flex items-center justify-center w-full h-full rounded-full border-2 border-white/10 bg-white/5 backdrop-blur-sm">
                    <Rocket className="w-10 h-10 text-white animate-pulse" strokeWidth={1.5} />
                 </div>
              </div>
            </div>
        </div>

        {/* Content */}
        <div className={cn("relative w-full h-full transition-opacity duration-1000", isLoaded ? "opacity-100" : "opacity-0")}>
            
            {/* THE WEBGL CANVAS - Use object-cover positioning for mobile crop instead of squish */}
            {/* Also provides the opening image on devices without WebGL. */}
            <img
              src="/hero-frames/ezgif-frame-001.jpg"
              alt=""
              fetchPriority="high"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <canvas
              data-testid="hero-canvas"
              ref={canvasRef} 
              className="relative w-full h-full block object-cover object-center" 
            />

            {/* Title Overlay - Improved mobile visibility */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none px-4"
              style={{ opacity: textOpacity }}
            >
              <div className="text-center">
                {/* Responsive title sizing that maintains visibility on all devices */}
                <h1 className="text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-black text-white tracking-tighter mb-4 drop-shadow-2xl leading-tight">
                  PROJECT <br /> PORTFOLIO
                </h1>
                
                {/* --- SCROLL INDICATOR - Better mobile positioning --- */}
                <div className="mt-8 sm:mt-12 md:mt-16 flex flex-col items-center gap-2 sm:gap-4">
                  <p className="text-white font-bold text-xs sm:text-sm md:text-base tracking-[0.15em] sm:tracking-[0.2em] animate-pulse drop-shadow-xl">
                    SCROLL TO EXPLORE
                  </p>
                  <ChevronDown className="w-6 h-6 sm:w-8 sm:h-8 text-white animate-bounce drop-shadow-xl" strokeWidth={2.5} />
                </div>
              </div>
            </div>
        </div>
        
      </div>
    </div>
  );
};

export default Hero;
