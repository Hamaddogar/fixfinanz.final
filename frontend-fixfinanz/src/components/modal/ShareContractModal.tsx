"use client";

import React, { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Expert {
  id: string;
  name: string;
  email: string;
  company: string;
  avatar: string;
}

interface ShareContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCheckContract: (selectedExperts: string[]) => void;
  contractNumber: string;
}

const ShareContractModal: React.FC<ShareContractModalProps> = ({
  isOpen,
  onClose,
  onCheckContract,
  contractNumber
}) => {
  const [selectedExperts, setSelectedExperts] = useState<string[]>([]);

  // Mock data for financial experts
  const experts: Expert[] = [
    {
      id: "1",
      name: "Nils Zierenberg",
      email: "nils.zierenberg@swisslife-select.de",
      company: "Swiss Life Select",
      avatar: "/images/agent-2.jpg"
    },
    {
      id: "2", 
      name: "khurram",
      email: "rajaziafatofficial@gmail.com",
      company: "Swiss Life Select",
      avatar: "/images/agent-3.jpg"
    }
  ];

  const handleExpertToggle = (expertId: string) => {
    setSelectedExperts(prev => 
      prev.includes(expertId) 
        ? prev.filter(id => id !== expertId)
        : [...prev, expertId]
    );
  };

  const handleCheckContract = () => {
    if (selectedExperts.length === 0) {
      return; // Could show a toast message here
    }
    onCheckContract(selectedExperts);
    onClose();
  };

  const handleClose = () => {
    setSelectedExperts([]);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Vertrag prüfen lassen</DialogTitle>
          <DialogDescription>
            Teile Vertrag #{contractNumber} mit einem Finanzexperten.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-2 text-sm font-semibold text-muted-foreground">Nr.</th>
                <th className="text-left py-3 px-2 text-sm font-semibold text-muted-foreground">Auswählen</th>
                <th className="text-left py-3 px-2 text-sm font-semibold text-muted-foreground">Experte</th>
              </tr>
            </thead>
            <tbody>
              {experts.map((expert, index) => (
                <tr key={expert.id} className="border-b last:border-b-0">
                  <td className="py-4 px-2 text-sm text-muted-foreground">#{index + 1}</td>
                  <td className="py-4 px-2">
                    <Checkbox
                      checked={selectedExperts.includes(expert.id)}
                      onCheckedChange={() => handleExpertToggle(expert.id)}
                    />
                  </td>
                  <td className="py-4 px-2">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={expert.avatar}
                        alt={expert.name}
                        className="w-10 h-10 rounded-full object-cover bg-muted"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.src = "/images/agent-2.jpg";
                        }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-secondary truncate">{expert.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{expert.email}</p>
                        <p className="text-xs text-muted-foreground truncate">{expert.company}</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={handleClose}>
            Schließen
          </Button>
          <Button type="button" onClick={handleCheckContract} disabled={selectedExperts.length === 0}>
            Prüfen lassen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ShareContractModal; 