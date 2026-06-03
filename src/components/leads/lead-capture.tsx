"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Send, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

const leadSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Please enter a valid email address"),
  website: z.string().url("Please enter a valid URL"),
});

type LeadFormData = z.infer<typeof leadSchema>;

interface LeadCaptureProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (leadId: string) => void;
  websiteUrl: string;
}

export function LeadCapture({ isOpen, onClose, onSuccess, websiteUrl }: LeadCaptureProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [honeypot, setHoneypot] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<LeadFormData>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      website: websiteUrl,
    },
  });

  const onSubmit = async (data: LeadFormData) => {
    if (honeypot) return;

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) throw new Error("Failed to save lead");

      const result = await response.json();
      setIsSuccess(true);
      reset();

      setTimeout(() => {
        onSuccess(result.data.id);
        setIsSuccess(false);
        onClose();
      }, 1500);
    } catch {
      alert("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      {isSuccess ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-8"
        >
          <CheckCircle className="h-16 w-16 text-emerald-400 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Report ready</h3>
          <p className="text-zinc-400">Loading your audit report&hellip;</p>
        </motion.div>
      ) : (
        <div>
          <div className="mb-6 pr-8">
            <h3 className="text-xl font-bold text-white mb-2">
              Get the full report
            </h3>
            <p className="text-sm text-zinc-400">
              Enter your details to receive the complete audit with
              prioritized issues and specific fixes.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <input
              type="text"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
            />

            <Input
              label="Your name"
              placeholder="Jane Smith"
              error={errors.name?.message}
              {...register("name")}
            />

            <Input
              label="Email address"
              type="email"
              placeholder="jane@company.com"
              error={errors.email?.message}
              {...register("email")}
            />

            <Input
              label="Website URL"
              placeholder="https://example.com"
              error={errors.website?.message}
              {...register("website")}
            />

            <Button
              type="submit"
              className="w-full"
              loading={isSubmitting}
            >
              Send me the report
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}
    </Modal>
  );
}
